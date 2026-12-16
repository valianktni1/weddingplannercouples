"""Optional presentation for an authorised household invitation or owner preview."""

PALETTES = {
    'embroidery': ('blue', 'blush', 'ivory', 'sage'),
    'silk': ('champagne', 'burgundy', 'emerald', 'rose'),
    'garden': ('lavender', 'peach', 'blush', 'white'),
    'luxury': ('black', 'navy', 'forest', 'ivory'),
}


def validate_animation(value):
    if value is None:
        return None
    if not isinstance(value, dict):
        raise ValueError('Check your animated invitation settings.')
    design = value.get('design')
    colour = value.get('colour')
    if not isinstance(design, str) or design not in PALETTES or colour not in PALETTES[design]:
        raise ValueError('Choose one of the four colours for this invitation.')
    music = value.get('music', False)
    if type(music) is not bool:
        raise ValueError('Choose whether to play music.')
    result = {'design': design, 'colour': colour, 'music': music}
    for key, limit in [('names', 100), ('initials', 2), ('day', 165), ('evening', 165)]:
        text = value.get(key, '')
        if not isinstance(text, str) or len(text) > limit or any(ord(ch)<32 for ch in text):
            raise ValueError('Check the wording and initials on your animated invitation.')
        result[key] = text.strip()
    return result


def presentation(site, audiences, guests):
    """Only pass published values for this link. Do not serialize a site or plan."""
    settings = site.get('animated')
    if not settings:
        return None
    events = [{'audience': a, 'message': settings.get(a, ''),
               'venue': site.get('venue_' + a, ''), 'arrival': site.get('arrival_' + a, '')}
              for a in audiences]
    recipients = [g['name'] for g in guests]
    return {
        'design': settings['design'], 'colour': settings['colour'], 'music': settings['music'],
        'names': settings.get('names') or site.get('title') or 'Our wedding',
        'initials': settings.get('initials', ''), 'date': site.get('date', ''), 'events': events,
        'recipient': (' & ' if len(recipients) == 2 else ', ').join(recipients),
    }

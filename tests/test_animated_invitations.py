"""Integration checks using temporary couples, unpublished data and local RSVP forms."""
import json
import re

import pytest
from app.animated_invitations import PALETTES, validate_animation
from test_app import app, headers, login, database
from test_guest_experience import setup, configure, answers, link, save_stationery


def animated(**overrides):
    return dict({'design': 'embroidery', 'colour': 'blue', 'music': True,
                 'day': 'DAY ONLY wording', 'evening': 'EVENING ONLY wording',
                 'initials': 'EJ', 'names': 'Emma & Jamie'}, **overrides)


def settings(page):
    return json.loads(re.search("data-invite='([^']+)'", page).group(1))


def test_all_colours_and_their_assets(app):
    client=login(app)
    setup(client)
    before=client.get('/api/state').json
    assert len(PALETTES)==4
    for design, colours in PALETTES.items():
        assert len(set(colours))==4
        for colour in colours:
            config=animated(design=design, colour=colour)
            assert configure(client, animated=config)['animated']==config
            preview=client.get('/website/preview?audience=evening').get_data(as_text=True)
            data=settings(preview)
            assert (data['design'],data['colour'])==(design,colour)
            assert 'DAY ONLY wording' not in preview and 'guest-rsvp-form' not in preview
    assert client.get('/api/state').json==before
    assert client.get('/api/invitations').json['invitations']==[]
    db=database(app)
    assert db.execute('SELECT count(*) FROM mail').fetchone()[0]==0
    assert db.execute('SELECT count(*) FROM stationery_drafts').fetchone()[0]==0
    db.close()
    for name in ['animation.js','editor.js','animation.css','seal.webp','paper.webp',
                 'estate.webp','relief.webp','stitching.webp']:
        assert client.get('/static/invitations/'+name).status_code==200
    assert 'animated-invitations' in client.get('/stationery').text
    assert 'animation-controls' in client.get('/website').text


@pytest.mark.parametrize('bad',[
    False, [], {}, animated(music='yes'), animated(design=['silk']), animated(colour='black'),
    animated(colour={}), animated(initials='ABCD'), animated(names='x'*101), animated(day='a\nb'),
    animated(evening='x'*166), animated(design='../silk')
])
def test_check_options(bad):
    with pytest.raises(ValueError):
        validate_animation(bad)


def test_household_privacy_and_replies(app):
    client=login(app)
    setup(client)
    guest=app.test_client()
    eve,day,both=link(client,('g2',)),link(client,('g1',)),link(client)
    assert 'data-invite=' not in guest.get(eve).text
    site=configure(client,animated=animated())
    evening=guest.get(eve).text
    assert settings(evening)['recipient']=='Robin'
    assert 'Evening Hall' in evening and 'EVENING ONLY wording' in evening
    for secret in ['DAY ONLY wording','Day Hall','SECRET DAY','Pat and Robin','12:30','g1-rsvp']:
        assert secret not in evening
    assert 'EVENING ONLY wording' not in guest.get(day).text
    assert len(settings(guest.get(both).text)['events'])==2
    assert settings(guest.get(both).text)['recipient']=='Pat & Robin'
    response=guest.post(both,data=answers(guest,both,site))
    assert response.status_code==200 and 'data-start="no"' in response.text
    assert client.get('/api/guest-summary').json['totals']['Evening']['Accepted']==1
    assert client.get('/api/guest-summary').json['totals']['Day']['Accepted']==1
    assert 'data-start="no"' in guest.post(both,data={**answers(guest,both,site),'g1-rsvp':''}).text
    configure(client,animated=None)
    assert 'data-invite=' not in guest.get(both).text
    assert 'guest-rsvp-form' in guest.get(both).text


def test_publish_revision_and_print_isolation(app):
    client=login(app)
    setup(client)
    save_stationery(client,'day')
    first=configure(client,use_stationery=True)
    stale=client.get('/api/website').json
    current=configure(client,animated=animated(),use_stationery=True)
    assert current['_designs']==first['_designs']
    assert client.put('/api/website',json=stale,headers=headers(client)).status_code==409
    body=client.get('/api/website').json
    body['site'].pop('animated')
    body['access_code']=''
    assert client.put('/api/website',json=body,headers=headers(client)).status_code==200
    assert client.get('/api/website').json['site']['animated']==animated()
    assert 'data-invite=' not in app.test_client().get('/weddings/emma-and-jamie').text
    assert 'data-invite=' in client.get('/website/preview?audience=all').text
    assert 'guest-invitation-art' in client.get('/website/preview?audience=day').text
    assert client.get('/api/stationery').json['drafts']['day']['revision']==1
    body=client.get('/api/website').json
    body['site']['animated']=animated(colour='navy')
    assert client.put('/api/website',json=body,headers=headers(client)).status_code==400
    assert client.get('/api/website').json['revision']==body['revision']
    body['site']['animated']=None
    assert client.put('/api/website',json=body).status_code==403
    db=database(app)
    db.execute("UPDATE weddings SET access_until='2020-01-01' WHERE id='wu1'")
    db.commit()
    db.close()
    assert client.put('/api/website',json=body,headers=headers(client)).status_code==403


def test_escaped_text_and_revoked_link(app):
    client=login(app)
    setup(client)
    unsafe="O'Neill </script><img onerror=x> & Andy"
    configure(client,animated=animated(names=unsafe))
    guest=app.test_client()
    path=link(client)
    html=guest.get(path).text
    assert unsafe not in html and settings(html)['names']==unsafe
    token=client.get('/api/invitations').json['invitations'][0]['id']
    assert client.post('/api/invitations/'+token+'/revoke',json={},headers=headers(client)).status_code==200
    assert guest.get(path).status_code==404

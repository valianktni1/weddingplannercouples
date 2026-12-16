(() => {
  'use strict';
  const designs = {
    embroidery: ['Embroidered Elegance', ['blue', 'blush', 'ivory', 'sage']],
    silk: ['The Silk Ribbon', ['champagne', 'burgundy', 'emerald', 'rose']],
    garden: ['Enchanted Garden', ['lavender', 'peach', 'blush', 'white']],
    luxury: ['Timeless Luxury', ['black', 'navy', 'forest', 'ivory']]
  };
  const labels = {blue:'Powder blue', rose:'Dusty rose', navy:'Midnight blue', forest:'Forest green'};
  window.IvoryAnimationEditor = (form, saved, readOnly) => {
    const find = selector => form.querySelector(selector);
    const area = find('#animated-invitations');
    const enabled = find('#animate-links');
    const gallery = find('.iv-designs');
    const colours = find('.iv-palette');
    const values = ['names','initials','day','evening'];
    const palette = {};
    let design = saved?.design || 'embroidery';
    palette[design] = saved?.colour || designs[design][1][0];
    enabled.checked = Boolean(saved);
    find('#iv-music').checked = Boolean(saved?.music);
    for (const key of values) find('#iv-'+key).value = saved?.[key] || '';
    function value(){
      if (!enabled.checked) return null;
      const config = {design,colour:palette[design],music:find('#iv-music').checked};
      for (const key of values) config[key] = find('#iv-'+key).value.trim();
      return config;
    }
    function changed(){
      form.dispatchEvent(new Event('change',{bubbles:true}));
    }
    function choose(){
      for (const item of gallery.children) {
        item.setAttribute('aria-pressed',String(item.dataset.style === design));
        item.firstElementChild.dataset.colour = palette[item.dataset.style];
      }
      for (const item of colours.children) item.setAttribute('aria-pressed',String(item.dataset.colour === palette[design]));
    }
    function showPalette(){
      colours.replaceChildren();
      for (const colour of designs[design][1]){
        const button = document.createElement('button');
        button.type='button'; button.disabled=readOnly;
        button.dataset.colour=colour;
        button.textContent=labels[colour] || colour[0].toUpperCase()+colour.slice(1);
        button.onclick=()=>{palette[design]=colour; choose(); changed()};
        colours.append(button);
      }
      choose();
    }
    for (const [key,[title,options]] of Object.entries(designs)){
      palette[key] ||= options[0];
      const button = document.createElement('button');
      button.type='button'; button.dataset.style=key; button.disabled=readOnly;
      const sample=document.createElement('span');
      sample.setAttribute('aria-hidden','true');sample.className='iv-sample iv-'+key;
      sample.append(document.createElement('i'));
      button.append(sample,document.createTextNode(title));
      button.onclick=()=>{design=key;showPalette();changed()};
      gallery.append(button);
    }
    showPalette();
    enabled.onchange=()=>{find('#animation-controls').hidden=!enabled.checked};
    enabled.onchange();
    function jump(){
      if (location.hash==='#animated-invitations'){
        area.open=true;area.scrollIntoView({block:'start'});
      }
    }
    for (const button of area.querySelectorAll('[data-try]')){
      button.onclick=()=>{
        const cfg=value(), audience=button.dataset.try;
        const field=key=>form.elements.namedItem(key).value.trim();
        window.IvoryInvitation.open({
          ...cfg,names:cfg.names||field('title')||'Our wedding',recipient:'Olivia & Ben',
          date:field('date'), events:[{audience,message:cfg[audience],arrival:field('arrival_'+audience),venue:field('venue_'+audience)}]
        },'editor');
      };
    }
    area.hidden=false;
    area.open=Boolean(saved);
    window.addEventListener('hashchange',jump);
    jump();
    return {value};
  };
})();

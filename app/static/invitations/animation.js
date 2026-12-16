(() => {
  'use strict';
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const el=(tag,name,text)=>{
    const item=document.createElement(tag);
    if(name) item.className=name;
    if(text) item.textContent=text;
    return item;
  };
  const action=(name,text,click)=>{
    const button=el('button',name,text);button.type='button';button.onclick=click;return button;
  };
  const initials=cfg=>{
    const words=cfg.names.trim().split(/\s*(?:&|\+|\band\b)\s*/i).filter(Boolean);
    return (cfg.initials||words.slice(0,2).map(w=>Array.from(w.trim())[0]).join('')).toLocaleUpperCase();
  };
  // A small original piano phrase. Audio is created only by an explicit gesture.
  function piano(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    const audio=new Audio(),bus=audio.createGain();
    const now=audio.currentTime;
    bus.gain.value=.15;bus.connect(audio.destination);
    const chords=[[50,57,62,66,69,73,69,66],[45,52,61,64,69,71,69,64],
      [47,54,59,62,66,73,74,69],[43,50,59,62,67,69,71,66],
      [50,57,62,66,69,74,76,78],[45,52,57,61,69,76,73,69],
      [43,50,55,59,67,71,69,66],[50,57,62,66,69,74]];
    let index=0;
    function schedule(){
      while(index<chords.length*8 && now+index*.425<audio.currentTime+1.6){
        const midi=chords[Math.floor(index/8)][index%8],t=now+.04+index*.425;
        index++;
        if(!midi)continue;
        for(const [mult,amount] of [[1,1],[2.001,.3],[3.007,.09],[4.01,.037]]){
          const voice=audio.createOscillator(),env=audio.createGain();
          voice.frequency.value=440*Math.pow(2,(midi-69)/12)*mult;
          env.gain.setValueAtTime(0,t);
          env.gain.linearRampToValueAtTime(amount*(midi<57?.47:.65),t+.016);
          env.gain.exponentialRampToValueAtTime(.0001,t+4.3/Math.sqrt(mult));
          voice.connect(env);env.connect(bus);voice.start(t);voice.stop(t+4.4);
        }
      }
    }
    schedule();const timer=setInterval(schedule,550);
    audio.resume().catch(()=>{});
    return ()=>{clearInterval(timer);bus.gain.setTargetAtTime(0,audio.currentTime,.04);setTimeout(()=>audio.close().catch(()=>{}),260)};
  }
  // Construct two tapered satin loops and loose tails. The curve and shine change as the knot releases.
  function ribbon(canvas){
    const g=canvas.getContext('2d');
    canvas.width=1200;canvas.height=1380;
    g.scale(1.2,1.2);g.translate(500,430);
    const stops=['#946645','#f1d7b0','#fff4e1','#e6c6a4','#bc8c67','#fae4c8','#fff3de','#93674e'];
    function band(path,x,y,x2,y2,colours=stops){
      const shape=new Path2D(path),shine=g.createLinearGradient(x,y,x2,y2);
      colours.forEach((value,i)=>shine.addColorStop(i/(colours.length-1),value));
      g.fillStyle=shine;g.shadowColor='#30130462';g.shadowBlur=18;g.shadowOffsetY=14;
      g.fill(shape);g.shadowColor='transparent';g.lineWidth=2;g.strokeStyle='#ffe9cc';g.stroke(shape);
    }
    function frame(t){
      g.clearRect(-500,-430,1000,1150);
      const release=Math.max(0,(t-.44)/.56);
      for(const side of [-1,1]){
        g.save();g.scale(side,1);g.translate(release*720,release*release*95);
        g.rotate(release*(side===1?.41:-.32));
        band('M-6 -31 Q186 -64 560 -58L560 62Q300 64 -6 39Z',0,-58,0,75);
        g.save();g.rotate(t*1.38+(side<0?.14:0));
        g.scale(1,1+t*.7);
        band('M-4 0C12 147 252 209 196 536L254 474L321 530C321 235 139 111 56 -11Z',80,14,219,521);
        g.restore();
        const loop=Math.max(.002,1-t*1.45);
        if(loop>.01){
          g.save();g.scale(loop,Math.sqrt(loop));g.rotate((side<0?.065:-.052)+.25*t);
          band('M0 9C156 -68 299 -275 390 -177C460 -102 347 63 17 36Z',64,26,376,-117,['#9b6948','#fff3de','#b78c67','#80593f','#946342','#482917','#b88660']);
          band('M-14 -29C137 -70 236 -301 359 -231Q402 -199 409 -116C357 -226 254 39 3 45Z',44,-23,362,-245);
          band('M16 -9 Q122 -38 217 -135 Q120 -52 30 19Z',16,0,215,-128,['#ab7655','#fffaec','#edc9a1']);
          g.restore()
        }
        g.restore()
      }
      if(release<.55){
        g.save();g.rotate(.15-t*.85);g.scale(1-release*1.68,1-release);
        band('M-63 -62 Q16 -84 64 -54 Q41 0 60 65 Q8 86 -65 54 Q-39 -3 -63 -62Z',-66,-12,65,4);
        g.restore()
      }
    }
    frame(0);let id;
    return {run(){const start=performance.now();function tick(ts){
      const p=Math.min(1,(ts-start)/1480);frame(p*p*(3-2*p));
      if(p<1)id=requestAnimationFrame(tick)
    }id=requestAnimationFrame(tick)},stop(){cancelAnimationFrame(id)}};
  }
  function buildCard(cfg){
    const inner=el('article','iv-card'),copy=el('div','iv-wording');
    const mixed=cfg.events.length>1;
    const text=mixed?'You’re invited':cfg.events[0].message||
      (cfg.events[0].audience==='evening'?'Join us for our evening reception':'Join us for our wedding');
    copy.append(el('p','iv-invite-line',text),el('h2','iv-title',cfg.names));
    if(cfg.date){
      const date=new Date(cfg.date+'T12:00:00');
      if(!isNaN(date))copy.append(el('p','iv-date',date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(',','')));
    }
    for(const event of cfg.events){
      const group=el('div','iv-event');
      if(mixed)group.append(el('p','iv-type',event.audience==='evening'?'Evening invitation':'Day invitation'));
      if(mixed&&event.message)group.append(el('p','iv-invite-line',event.message));
      if(event.venue)group.append(el('p','iv-venue',event.venue));
      if(event.arrival)group.append(el('p','iv-arrival','Please arrive at '+event.arrival));
      if(group.childNodes.length)copy.append(group);
    }
    inner.append(copy);
    return inner;
  }
  function makeEnvelope(cfg){
    const shell=el('div','iv-envelope');
    shell.setAttribute('aria-hidden','true');
    for(const side of ['lower','upper']){
      const face=el('div','iv-face iv-'+side),paper=el('div','iv-stock');
      paper.append(el('div','iv-trim'));
      face.append(paper);
      if(side==='upper'&&cfg.design==='embroidery')face.append(el('div','iv-flowers'));
      shell.append(face);
    }
    if(cfg.design==='silk')shell.append(el('canvas','iv-silk-bow'));
    else for(const half of ['a','b']){
      const seal=el('div','iv-seal iv-'+half);
      seal.append(el('span','iv-wax'),el('span','iv-stamp',initials(cfg)));shell.append(seal);
    }
    shell.append(el('span','iv-gleam'));
    const label=el('div','iv-recipient');
    if(cfg.recipient?.length>22)label.classList.add('iv-family');
    label.append(el('span','',cfg.recipient?'Especially for':'Your invitation'));
    if(cfg.recipient)label.append(el('em','',cfg.recipient));
    shell.append(label);
    return shell;
  }
  function garden(stage){
    const particles=el('div','iv-petals');
    particles.setAttribute('aria-hidden','true');
    for(let i=0;i<16;i++){
      const p=el('i','');
      p.style.cssText='left:'+((37*i+3)%100)+'%;animation-delay:'+(i*.135)+'s;animation-duration:'+(3+(i%4)*.67)+'s';
      particles.append(p);
    }
    for(let i=0;i<2;i++)particles.append(el('b','iv-butterfly'));
    stage.append(particles);
  }
  function open(cfg,mode){
    const modal=el('dialog','iv-view iv-'+cfg.design);
    if(!modal.showModal)return;
    modal.dataset.colour=cfg.colour;
    modal.setAttribute('aria-label',mode==='editor'?'Invitation preview':'Your invitation');
    const stage=el('div','iv-stage'),bar=el('div','iv-bar'),controls=el('div','iv-controls');
    const card=buildCard(cfg),envelope=makeEnvelope(cfg);
    let bow,finished,stopMusic,musicEnd;
    const preview=mode==='editor';
    let wantsMusic=cfg.music;
    const sound=action('iv-text','Music on',()=>{
      wantsMusic=!wantsMusic;
      if(!wantsMusic)quiet();
      else if(!start.hidden){sound.textContent='Music on';sound.setAttribute('aria-pressed','true')}
      else play();
    });
    const skip=action('iv-text','Skip animation',()=>{wantsMusic=false;quiet();reveal(true)});
    const start=action('iv-trigger','',()=>reveal(false));
    start.append(el('span','',cfg.design==='silk'?'Tap the bow to open':'Tap the seal to open'));
    start.setAttribute('aria-label','Open invitation'+(cfg.recipient?' for '+cfg.recipient:''));
    const exit=action('iv-text',preview?'Close preview':'Close',()=>modal.close());
    function quiet(){
      if(stopMusic)stopMusic();
      stopMusic=null;clearTimeout(musicEnd);sound.textContent='Music off';sound.setAttribute('aria-pressed','false');
    }
    function play(){
      if(!wantsMusic||stopMusic)return;
      try{stopMusic=piano()}catch{}
      if(!stopMusic){sound.textContent='Sound unavailable';sound.setAttribute('aria-pressed','false');return}
      sound.textContent='Music on';sound.setAttribute('aria-pressed','true');
      musicEnd=setTimeout(()=>{wantsMusic=false;quiet()},31000);
    }
    function next(anchor){
      modal.close();
      const target=document.getElementById(anchor);
      if(!target)return;
      target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    }
    function finish(){
      clearTimeout(finished);bow?.stop();
      stage.classList.add('iv-revealed');
      envelope.hidden=start.hidden=skip.hidden=true;
      controls.hidden=false;card.removeAttribute('inert');card.tabIndex=0;
      controls.firstElementChild.focus({preventScroll:true});
    }
    function reveal(instant){
      clearTimeout(finished);
      if(instant||reduce.matches){if(!instant)play();finish();return}
      play();bow?.run();stage.classList.add('iv-playing');
      start.hidden=true;
      skip.focus({preventScroll:true});
      finished=setTimeout(finish,cfg.design==='silk'?3570:3190);
    }
    function replay(){
      quiet();bow?.stop();
      stage.classList.remove('iv-playing','iv-revealed');
      controls.hidden=true;start.hidden=skip.hidden=envelope.hidden=false;
      card.setAttribute('inert','');card.scrollTop=0;
      if(cfg.design==='silk')bow=ribbon(envelope.querySelector('canvas'));
      void stage.offsetWidth;
      if(!reduce.matches)reveal(false);else start.focus();
    }
    if(preview)controls.append(action('iv-primary','Back to designs',()=>modal.close()));
    else controls.append(action('iv-primary',mode==='preview'?'Preview RSVP':'RSVP',()=>next('our-rsvp')),
      action('iv-text','Details',()=>next('wedding-top')));
    controls.append(action('iv-text',reduce.matches?'Envelope':'Replay',replay));
    bar.append(skip);
    if(cfg.music){sound.setAttribute('aria-pressed','true');bar.append(sound)}
    bar.append(exit);controls.hidden=true;card.setAttribute('inert','');
    stage.append(card,envelope,start);
    if(cfg.design==='luxury')stage.append(el('div','iv-fold',initials(cfg)));
    if(cfg.design==='garden')garden(stage);
    modal.append(bar,stage,controls);
    document.body.append(modal);
    modal.onclose=()=>{clearTimeout(finished);bow?.stop();quiet();modal.remove()};
    modal.showModal();start.focus({preventScroll:true});
    // Longer invitations stay readable and scroll inside their paper, above the artwork.
    const fit=()=>{
      if(modal.open && card.scrollHeight>card.clientHeight+2)card.classList.add('iv-long');
    };
    document.fonts.ready.then(fit);
    if(window.ResizeObserver){
      const observer=new ResizeObserver(fit);
      observer.observe(card);
      modal.addEventListener('close',()=>observer.disconnect(),{once:true});
    }
    if(cfg.design==='silk')bow=ribbon(envelope.querySelector('canvas'));
  }
  window.IvoryInvitation={open};
  const launcher=document.getElementById('iv-open');
  if(launcher && typeof HTMLDialogElement!=='undefined'&&HTMLDialogElement.prototype.showModal){
    const cfg=JSON.parse(launcher.dataset.invite);
    launcher.hidden=false;
    launcher.onclick=()=>open(cfg,launcher.dataset.preview==='yes'?'preview':'guest');
    if(launcher.dataset.start==='yes'&&!location.hash&&!reduce.matches)launcher.click();
  }
})();

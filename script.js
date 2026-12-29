const menuButton = document.querySelector('[data-menu-button]');
const nav = document.querySelector('[data-nav]');
if (menuButton && nav) {
  const close = () => { nav.classList.remove('is-open'); menuButton.setAttribute('aria-expanded','false'); };
  menuButton.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded',String(open));
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click',close));
  document.addEventListener('keydown', e => { if (e.key==='Escape' && nav.classList.contains('is-open')) { close(); menuButton.focus(); } });
}
const filters = [...document.querySelectorAll('[data-filter]')];
const projects = [...document.querySelectorAll('[data-kind]')];
filters.forEach(button => button.addEventListener('click', () => {
  filters.forEach(b => b.setAttribute('aria-pressed',String(b===button)));
  const filter = button.dataset.filter;
  projects.forEach(card => card.hidden = filter!=='all' && card.dataset.kind!==filter);
}));

// Seamless, alternating marquee rows with native manual scrolling when paused.
function initPortfolioRotation(toggleSelector, railSelector, rowSelector, speeds) {
  const toggle=document.querySelector(toggleSelector);
  const rails=[...document.querySelectorAll(railSelector)];
  if (!toggle || !rails.length) return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  const states=rails.map((rail,i)=>({
    rail, originals:[...rail.children], direction:i%2===0?1:-1,
    speed:speeds[i%speeds.length], cycle:0, position:0,
    hover:false, focus:false, holdUntil:0, wasMoving:false, clones:[]
  }));
  const stateById=new Map(states.map(s=>[s.rail.id,s]));
  const modulo=(x,n)=>((x%n)+n)%n;
  function appendCopy(s) {
    const fragment=document.createDocumentFragment();
    for (const original of s.originals) {
      const copy=original.cloneNode(true);
      copy.setAttribute('aria-hidden','true');
      copy.setAttribute('data-stack-clone','');
      s.clones.push(copy);fragment.append(copy);
    }
    s.rail.append(fragment);
  }
  function clearCopies(s) {
    s.clones.forEach(c=>c.remove());s.clones=[];
    s.rail.classList.remove('is-rotating');s.cycle=0;s.wasMoving=false;
  }
  function rebuild(s,initial=false) {
    const previous=s.cycle?modulo(s.rail.scrollLeft,s.cycle):s.rail.scrollLeft;
    clearCopies(s);
    if(paused || !s.originals.length || s.rail.clientWidth===0)return;
    // Duplicate whole groups to keep enough content on both sides of the loop.
    appendCopy(s);
    const first=s.originals[0].getBoundingClientRect();
    const duplicate=s.clones[0].getBoundingClientRect();
    s.cycle=duplicate.left-first.left;
    if(s.cycle<1){clearCopies(s);return;}
    for(let i=0;i<10 && s.rail.scrollWidth<s.cycle+s.rail.clientWidth+4;i++)appendCopy(s);
    s.rail.classList.add('is-rotating');
    s.position=initial && s.direction<0?s.cycle*.5:modulo(previous,s.cycle);
    s.rail.scrollLeft=s.position;
  }
  function setPaused(value) {
    paused=value;
    toggle.textContent=paused?'Resume rotation':'Pause rotation';
    for(const s of states){
      if(paused){
        const offset=s.cycle?modulo(s.rail.scrollLeft,s.cycle):s.rail.scrollLeft;
        clearCopies(s);
        s.rail.scrollLeft=Math.min(offset,Math.max(0,s.rail.scrollWidth-s.rail.clientWidth));
      }else rebuild(s,true);
    }
  }
  toggle.hidden=false;
  toggle.addEventListener('click',()=>setPaused(!paused));
  reduced.addEventListener('change',e=>{if(e.matches)setPaused(true);});
  states.forEach(s=>{
    const row=s.rail.closest(rowSelector);
    row.addEventListener('pointerenter',()=>{s.hover=true;});
    row.addEventListener('pointerleave',()=>{s.hover=false;});
    row.addEventListener('focusin',()=>{s.focus=true;});
    row.addEventListener('focusout',e=>{if(!row.contains(e.relatedTarget))s.focus=false;});
    s.rail.addEventListener('pointerdown',()=>{s.holdUntil=performance.now()+5000;});
    s.rail.addEventListener('wheel',()=>{s.holdUntil=performance.now()+3500;},{passive:true});
  });
  document.querySelectorAll('[data-stack-scroll]').forEach(button=>{
    const s=stateById.get(button.getAttribute('aria-controls'));
    if(!s)return;
    button.addEventListener('click',()=>{
      s.holdUntil=performance.now()+3500;
      s.wasMoving=false;
      s.rail.scrollBy({left:Number(button.dataset.stackScroll)*Math.max(140,s.rail.clientWidth*.65),behavior:reduced.matches?'auto':'smooth'});
    });
  });
  setPaused(paused);
  let last=performance.now();
  function frame(now){
    const delta=Math.min(50,Math.max(0,now-last));last=now;
    for(const s of states){
      const moving=!paused && !document.hidden && s.cycle>0 && !s.hover && !s.focus && now>s.holdUntil;
      if(!moving){s.wasMoving=false;continue;}
      if(!s.wasMoving){s.position=modulo(s.rail.scrollLeft,s.cycle);s.wasMoving=true;}
      s.position=modulo(s.position+s.direction*s.speed*delta/1000,s.cycle);
      s.rail.scrollLeft=s.position;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  let resizeTimer;
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!paused)states.forEach(s=>rebuild(s));},150);});
}
initPortfolioRotation('[data-stack-motion]','.stack-rail','.stack-row',[26,22,24]);
initPortfolioRotation('[data-focus-motion]','.focus-rail','.focus-strip-inner',[30]);

// PowerShell-inspired portfolio console. Local, read-only command lookup; no shell, network, or eval.
(() => {
  const term=document.querySelector('[data-console]');
  if(!term) return;
  const command=term.querySelector('[data-console-command]');
  const output=term.querySelector('[data-console-output]');
  const form=term.querySelector('[data-console-form]');
  const input=term.querySelector('[data-console-input]');
  const shortcuts=term.querySelector('[data-console-shortcuts]');
  const execute=term.querySelector('[data-console-execute]');
  const responses=new Map([
    ['whoami','Christian G. DeJesus\nIT infrastructure & networking\nBogota Public Schools\nFounder, Vorelis Technologies'],
    ['get-projects','Explore Selected work below:\n• Vorelis cloud infrastructure\n• Endpoint & visitor management\n• Linux homelab\n• Planned enterprise GNS3 and Intune labs'],
    ['get-certs','Earned: CompTIA A+, Network+,\nSecurity+, Microsoft AZ-900.\nCurrent focus: Cisco CCNA.'],
    ['get-focus','Enterprise networking, Microsoft 365,\nEntra ID, Intune, Linux, virtualization,\nand network security.\nTarget industries: healthcare and higher education.'],
    ['get-help','PORTFOLIO COMMANDS\nwhoami       Professional overview\nGet-Projects Selected work\nGet-Certs    Credentials\nGet-Focus    Technical interests\nClear-Host   Clear the console\n\nP.S. Try Get-Secret.'],
    ['clear-host',''],
    ['get-secret','[ EASTER EGG UNLOCKED ]\n\nWhen I’m not building networks,\nI’m collecting Spawn comics.\nMy custom-built workstation is named Jade.\n\nIT by trade. Comic nerd by choice.']
  ]);
  const aliases=new Map([
    ['projects','get-projects'],['certs','get-certs'],['focus','get-focus'],
    ['help','get-help'],['clear','clear-host'],['cls','clear-host'],
    ['get-easteregg','get-secret'],['get-easter-egg','get-secret']
  ]);
  function run(raw){
    const entered=String(raw).trim().replace(/\s+/g,' ').slice(0,60);
    if(!entered)return;
    const normalized=entered.toLowerCase();
    const key=aliases.get(normalized)??normalized;
    command.textContent=entered;
    output.textContent=responses.get(key)??'Command not recognized. Type Get-Help.';
    output.classList.toggle('console-easter-egg',key==='get-secret');
    input.value='';
  }
  form.hidden=false;shortcuts.hidden=false;
  // Direct events avoid form-submission restrictions in embedded previews.
  const executeInput=()=>{run(input.value.trim()||'Get-Help');input.focus();};
  execute.addEventListener('click',executeInput);
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.isComposing){e.preventDefault();executeInput();}
  });
  shortcuts.addEventListener('click',e=>{const button=e.target.closest('[data-console-run]');if(button)run(button.dataset.consoleRun);});
})();

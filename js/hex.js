var hexHistoryNavigation=(function(){
  var navigation=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];
  return navigation?navigation.type==='back_forward':
    !!(performance.navigation&&performance.navigation.type===2);
})();
if(hexHistoryNavigation)document.documentElement.classList.add('hex-history-navigation');

(function(){
  var root=document.documentElement;
  var curtain,frame=0,transition=null;
  var historyDirectionKey='hex-history-curtain-direction';
  var backwards=true;
  function getHistoryDirection(activation){
    if(!activation||!activation.from||!activation.entry)return null;
    var fromIndex=activation.from.index;
    var toIndex=activation.entry.index;
    if(!Number.isInteger(fromIndex)||!Number.isInteger(toIndex)||
      fromIndex<0||toIndex<0||fromIndex===toIndex)return null;
    return toIndex<fromIndex;
  }
  function restoreHistoryDirection(activation){
    var direction=getHistoryDirection(activation);
    try{
      var saved=JSON.parse(sessionStorage.getItem(historyDirectionKey)||'null');
      sessionStorage.removeItem(historyDirectionKey);
      if(direction===null&&saved&&saved.url===location.href&&Date.now()-saved.time<30000){
        direction=saved.backwards;
      }
    }catch(error){}
    if(direction!==null)backwards=direction;
  }
  function clearCurtain(){
    cancelAnimationFrame(frame);
    if(curtain){curtain.remove();curtain=null;}
    root.classList.remove('hex-history-snapshot');
    root.style.removeProperty('--hex-history-old-clip');
    if(transition){
      var current=transition;
      transition=null;
      current.skipTransition();
    }
  }
  function leaveHistoryPage(){
    clearCurtain();
    root.classList.remove('hex-history-navigation');
    backwards=true;
  }
  function createCurtain(){
    var overlay=document.createElement('div');
    overlay.className='hex-history-curtain';
    overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML='<span class="hex-opening-curtain-track"><i></i><i></i><i></i><i></i></span>';
    (document.body||root).appendChild(overlay);
    curtain=overlay;
    return overlay;
  }
  function canAnimate(){
    return !!Element.prototype.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function keepHistorySnapshot(event){
    // The CMS head's non-capture handlers skip transitions without a link-click handoff.
    if(window.hexPageTransition&&event.viewTransition)event.stopImmediatePropagation();
  }
  function playCurtain(overlay){
    if(curtain!==overlay||!transition)return;
    var track=overlay.firstElementChild;
    var bands=Array.from(track.children);
    var animations=hexAnimateCurtain(track,bands,false,backwards,930);
    function revealBehindCurtain(){
      if(curtain!==overlay)return;
      var width=root.clientWidth;
      var bounds=track.getBoundingClientRect();
      // Place the seam beneath the bands so the outgoing and incoming pages meet inside the curtain.
      var edge=Math.max(0,Math.min(width,(bounds.left+bounds.right)/2));
      root.style.setProperty('--hex-history-old-clip',backwards
        ?'inset(0 0 0 '+edge+'px)':'inset(0 '+(width-edge)+'px 0 0)');
      frame=requestAnimationFrame(revealBehindCurtain);
    }
    revealBehindCurtain();
    function finish(){
      if(curtain===overlay)clearCurtain();
    }
    animations.track.finished.then(finish,finish);
  }
  function waitForPage(overlay){
    var start=performance.now();
    function check(){
      if(curtain!==overlay)return;
      var ready=document.readyState==='complete'&&
        (!document.fonts||document.fonts.status==='loaded')&&
        !root.matches('.hex-opening-pending,.hex-hero-display-wait,.hex-reload-header-pending,.hex-motion-preparing')&&
        !document.querySelector('.hex-page-hero[aria-busy="true"],#hex-motion-preparation-cover');
      if(ready){
        frame=requestAnimationFrame(function(){playCurtain(overlay);});
      }else if(performance.now()-start>=5000){
        clearCurtain();
      }else{
        frame=requestAnimationFrame(check);
      }
    }
    check();
  }
  window.addEventListener('pageswap',function(event){
    if(!event.activation)return;
    if(event.activation.navigationType==='traverse'){
      keepHistorySnapshot(event);
      document.dispatchEvent(new Event('hex:history-page-swap'));
      root.classList.add('hex-history-navigation');
      var direction=getHistoryDirection(event.activation);
      if(direction!==null&&event.activation.entry.url){
        try{
          sessionStorage.setItem(historyDirectionKey,JSON.stringify({
            url:event.activation.entry.url,time:Date.now(),backwards:direction
          }));
        }catch(error){}
      }
    }else{
      leaveHistoryPage();
    }
  },true);
  window.addEventListener('pagereveal',function(event){
    var activation=window.navigation&&window.navigation.activation;
    if(activation?activation.navigationType!=='traverse':!hexHistoryNavigation)return;
    keepHistorySnapshot(event);
    root.classList.add('hex-history-navigation');
    restoreHistoryDirection(activation);
    if(!event.viewTransition)return;
    if(!canAnimate()){
      event.viewTransition.skipTransition();
      return;
    }
    var current=event.viewTransition;
    transition=current;
    root.classList.add('hex-history-snapshot');
    var overlay=createCurtain();
    current.ready.then(function(){
      if(transition===current)waitForPage(overlay);
    },function(){
      if(transition===current)clearCurtain();
    });
    current.finished.then(function(){
      if(transition===current)clearCurtain();
    });
  },true);
  window.addEventListener('pagehide',leaveHistoryPage);
  document.addEventListener('hex:page-cover-start',leaveHistoryPage);
  window.addEventListener('pageshow',function(event){
    if(!event.persisted&&!hexHistoryNavigation)return;
    root.classList.add('hex-history-navigation');
  });
})();

function hexAnimateCurtain(track,bands,vertical,backwards,duration){
  var entryEnd=.21,sweepEnd=.60,thinExitStart=.80;
  var bandAnimations=[];
  var trackAnimation=track.animate(
    vertical
      ?(backwards
        ?[
          {transform:"translate3d(0,-61vh,0)"},
          {transform:"translate3d(0,-45vh,0)",offset:entryEnd},
          {transform:"translate3d(0,40vh,0)",offset:sweepEnd},
          {transform:"translate3d(0,calc(100vh - 40px),0)",offset:thinExitStart},
          {transform:"translate3d(0,101vh,0)"}
        ]
        :[
          {transform:"translate3d(0,calc(161vh - 100%),0)"},
          {transform:"translate3d(0,calc(145vh - 100%),0)",offset:entryEnd},
          {transform:"translate3d(0,calc(60vh - 100%),0)",offset:sweepEnd},
          {transform:"translate3d(0,calc(40px - 100%),0)",offset:thinExitStart},
          {transform:"translate3d(0,calc(-1vh - 100%),0)"}
        ])
      :(backwards
        ?[
          {transform:"translate3d(-61vw,0,0)"},
          {transform:"translate3d(-45vw,0,0)",offset:entryEnd},
          {transform:"translate3d(40vw,0,0)",offset:sweepEnd},
          {transform:"translate3d(calc(100vw - 40px),0,0)",offset:thinExitStart},
          {transform:"translate3d(101vw,0,0)"}
        ]
        :[
          {transform:"translate3d(calc(161vw - 100%),0,0)"},
          {transform:"translate3d(calc(145vw - 100%),0,0)",offset:entryEnd},
          {transform:"translate3d(calc(60vw - 100%),0,0)",offset:sweepEnd},
          {transform:"translate3d(calc(40px - 100%),0,0)",offset:thinExitStart},
          {transform:"translate3d(calc(-1vw - 100%),0,0)"}
        ]),
    {
      duration:duration,
      easing:"cubic-bezier(0,.6,.25,1)",
      fill:"both"
    }
  );

  bands.forEach(function(band,bandIndex){
    var order=backwards
      ?bands.length-1-bandIndex
      :bandIndex;
    var bandDelay=order*45;
    // 最後尾の帯だけ30ms早め、先行する3本へ自然に追いつかせる。
    // 1〜3本目の開始時刻と変形カーブは変更しない。
    if(order===bands.length-1){bandDelay-=30;}
    // 参考サイトと同じく、各帯には短縮しない800msを与える。
    var bandDuration=800;
    var sizeFrames=vertical
      ?[
        {height:"10px"},
        {height:"15vh",offset:.22},
        {height:"15vh",offset:.45},
        {height:"10px",offset:.76},
        {height:"10px"}
      ]
      :[
        {width:"10px"},
        {width:"15vw",offset:.22},
        {width:"15vw",offset:.45},
        {width:"10px",offset:.76},
        {width:"10px"}
      ];

    bandAnimations.push(band.animate(sizeFrames,{
      duration:bandDuration,
      delay:bandDelay,
      easing:"cubic-bezier(0,.6,.25,1)",
      fill:"both"
    }));
  });
  return {track:trackAnimation,bands:bandAnimations};
}

/* head側の丸開きは、白い準備幕が実際に外れてから開始する。 */
(function(){
  var handoff=window.hexPageTransition;
  if(!handoff)return;
  try{
    var headerIntro=JSON.parse(sessionStorage.getItem('hex-header-intro-v1')||'null');
    sessionStorage.removeItem('hex-header-intro-v1');
    if(!hexHistoryNavigation&&headerIntro&&headerIntro.url===location.href&&Date.now()-headerIntro.time<45000&&handoff.incoming){
      handoff.headerIntro=true;
      handoff.introDisplayedAt=Number(headerIntro.displayedAt)||0;
      document.documentElement.classList.add('hex-header-intro-handoff');
    }
  }catch(error){}
  var anchorReady=!!handoff.anchorReady;
  Object.defineProperty(handoff,'anchorReady',{
    configurable:true,
    get:function(){
      var root=document.documentElement;
      var ready=anchorReady&&
        !root.matches('.hex-motion-preparing,.hex-opening-pending,.hex-hero-display-wait')&&
        !document.getElementById('hex-motion-preparation-cover');
      if(ready&&handoff.headerIntro&&!root.classList.contains('hex-history-navigation')){
        root.classList.add('hex-header-intro-ready');
      }
      return ready;
    },
    set:function(value){anchorReady=!!value;}
  });
})();

// Defer non-hero work until the existing four-second hero timer completes.
var hexHomeContentReleased=false;
var hexHomeContentTasks=new Map();
function hexHomeIntroPending(){
  var hero=document.querySelector('.hex-hero-wrap');
  return !hexHomeContentReleased&&!!hero&&!hero.classList.contains('is-intro-complete')&&
    !hero.classList.contains('is-intro-departed');
}
function hexDeferHomeContent(key,task){
  if(!hexHomeIntroPending())return false;
  hexHomeContentTasks.set(key,task);
  return true;
}
function hexReleaseHomeContent(){
  if(hexHomeContentReleased)return;
  hexHomeContentReleased=true;
  var tasks=Array.from(hexHomeContentTasks.values());
  hexHomeContentTasks.clear();
  tasks.forEach(function(task){window.setTimeout(task,0);});
}
document.addEventListener('hex:hero-intro-complete',hexReleaseHomeContent);
document.addEventListener('hex:hero-departed',hexReleaseHomeContent);

function hexSetCatchRollCharacter(span,character){
  span.textContent=character===' '?'\u00a0':character;
}

function hexPlayHeroControlPop(element){
  if(!element||!element.animate||
    window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  element.animate([{scale:'.8'},{scale:'1'}],{
    duration:400,easing:'cubic-bezier(.175,.885,.32,1.275)'
  });
}

/* メインタイトル：SPは表示幅、開幕2〜5番は全端末で画面幅50%へ収める。 */
(function(){
  'use strict';
  var titles=new Map(),frame=0,knownWidth=document.documentElement.clientWidth;
  function restore(main,original){
    if(original.value)main.style.setProperty('font-size',original.value,original.priority);
    else main.style.removeProperty('font-size');
  }
  function measure(main,style){
    var node=document.createElement('span');
    node.style.cssText='position:fixed;left:0;top:0;display:inline-block;width:max-content;max-width:none;white-space:pre;visibility:hidden;pointer-events:none;transform:none;padding:0;margin:0;border:0;';
    ['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariant','fontKerning','letterSpacing','wordSpacing','textTransform'].forEach(function(key){node.style[key]=style[key];});
    var chars=main.querySelectorAll(':scope > .hex-catch-roll-char,:scope > .hex-opening-intro-char,:scope > .hex-top-title-char');
    if(chars.length){
      Array.prototype.forEach.call(chars,function(char){
        var copy=document.createElement('span');
        copy.style.cssText='display:inline-block;white-space:pre;padding:0;margin:0;border:0;';
        copy.textContent=char.textContent;node.appendChild(copy);
      });
    }else{node.textContent=main.textContent;}
    document.body.appendChild(node);
    var width=node.getBoundingClientRect().width;
    node.remove();
    return width;
  }
  function fit(main,original){
    if(!main.isConnected)return false;
    var previous=main.style.getPropertyValue('font-size');
    restore(main,original);
    var isOpeningSlide=main.classList.contains('hex-opening-slide-title');
    var isSectionTitle=main.matches('h2.hex-section-title,.hex-section-title .hex-title-arc');
    var isCharacterTitle=main.matches('.hex-character-copy-stage .hex-opening-sub');
    if(document.documentElement.clientWidth>768&&!isOpeningSlide&&!isSectionTitle&&!isCharacterTitle)return previous!==main.style.getPropertyValue('font-size');
    var parent=main.parentElement;
    if(!parent||!main.getClientRects().length)return false;
    var style=getComputedStyle(main),parentStyle=getComputedStyle(parent);
    var base=parseFloat(style.fontSize);
    var parentWidth=parent.clientWidth-(parseFloat(parentStyle.paddingLeft)||0)-(parseFloat(parentStyle.paddingRight)||0);
    var viewport=document.documentElement.clientWidth;
    var available=Math.min(parentWidth||viewport-32,viewport-32);
    if(isOpeningSlide&&viewport>768)available=Math.min(available,viewport*.5);
    // 影・縁取りは計測文字幅に含まれないため、右下の余裕を別に確保する。
    var outline=parseFloat(style.webkitTextStrokeWidth)||0;
    var shadow=style.textShadow&&style.textShadow!=='none'?8:0;
    available-=Math.max(outline,shadow)+2;
    var natural=measure(main,style);
    if(base>0&&natural>available&&available>0){
      var size=base*available/natural;
      main.style.setProperty('font-size',(Math.floor(size*100)/100)+'px','important');
      // 固定pxの文字間隔などによる誤差も実測して収める。
      for(var i=0;i<(isSectionTitle?4:2);i++){
        var actual=measure(main,getComputedStyle(main));
        if(actual<=available+.1)break;
        size*=available/actual;
        main.style.setProperty('font-size',(Math.floor(size*100)/100)+'px','important');
      }
    }
    return previous!==main.style.getPropertyValue('font-size');
  }
  function run(){
    frame=0;var changed=false;
    if(hexDeferHomeContent('title-fit',run)){
      var mobile=document.documentElement.clientWidth<=768;
      titles.forEach(function(original,main){
        if(main.closest('.hex-hero-wrap')||
          (mobile&&main.classList.contains('hex-opening-slide-title')))fit(main,original);
      });
      return;
    }
    /* 日本語だけの下層H2は、文字分割せずに幅を調整する。 */
    document.querySelectorAll('h2.hex-section-title:not([data-en]:not([data-en=""]))').forEach(function(main){
      if(!titles.has(main))titles.set(main,{value:main.style.getPropertyValue('font-size'),priority:main.style.getPropertyPriority('font-size')});
      main.classList.add('hex-title-fit-one-line');
    });
    titles.forEach(function(original,main){if(fit(main,original))changed=true;});
    if(changed&&window.hexMotion&&window.hexMotion.refreshLayout)window.hexMotion.refreshLayout();
  }
  function queue(){if(!frame)frame=window.requestAnimationFrame(run);}
  window.hexRegisterMainTitle=function(main){
    if(!main)return;
    if(!titles.has(main))titles.set(main,{value:main.style.getPropertyValue('font-size'),priority:main.style.getPropertyPriority('font-size')});
    main.classList.add('hex-title-fit-one-line');queue();
  };
  window.hexUnregisterMainTitle=function(main){titles.delete(main);};
  function onWidthChange(){
    var width=document.documentElement.clientWidth;
    if(width===knownWidth)return;
    knownWidth=width;queue();
  }
  window.addEventListener('resize',onWidthChange,{passive:true});
  window.addEventListener('hex:viewport-resize',onWidthChange,{passive:true});
  window.addEventListener('load',queue,{once:true});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',queue,{once:true});
  else queue();
  ['hex:hero-layout-updated','hex:opening-finished','hex:top-returned'].forEach(function(name){document.addEventListener(name,queue);});
  if(document.fonts){
    document.fonts.ready.then(queue);
    if(document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',queue);
  }
})();

/* 通常の画面寸法を使用。タッチ中の高さ保持・停止待ち・解除時の一括更新は行わない。 */
(function(){
  'use strict';
  var root=document.documentElement;
  var frame=0,forcePending=false;
  function height(){return Math.max(1,window.innerHeight||root.clientHeight||1);}
  var emittedWidth=window.innerWidth,emittedHeight=height();
  window.hexViewportHeight=height;
  /* 既存の呼び出し側との互換用。画面高さは保持しない。 */
  window.hexViewportIsHeld=function(){return false;};
  function notify(force){
    forcePending=forcePending||!!force;
    if(frame)return;
    frame=window.requestAnimationFrame(function(){
      frame=0;
      var width=window.innerWidth,currentHeight=height();
      var changed=width!==emittedWidth||Math.abs(currentHeight-emittedHeight)>.5;
      var forced=forcePending;forcePending=false;
      if(!changed&&!forced)return;
      emittedWidth=width;emittedHeight=currentHeight;
      window.dispatchEvent(new Event('hex:viewport-resize'));
    });
  }
  window.addEventListener('resize',function(){notify(false);},{passive:true});
  window.addEventListener('orientationchange',function(){notify(true);},{passive:true});
  window.addEventListener('pageshow',function(){notify(true);},{passive:true});
})();

/* 背景の柄は画面に固定し、形状レイヤーだけを通常レイアウトで動かす。
   座標補正は中央寄せ用transformをleft/topへ置換する初期化のみ。スクロール量は使わない。 */
window.hexPrepareFixedBackgroundLayer=function(layer){
  var style=getComputedStyle(layer);
  var transform=style.transform;
  if(transform&&transform!=='none'){
    var matrix=new DOMMatrixReadOnly(transform);
    // 共通背景の形状レイヤーは平行移動のみ。移動量を通常配置へ移す。
    if(matrix.is2D&&matrix.a===1&&matrix.b===0&&matrix.c===0&&matrix.d===1){
      if(matrix.e){
        if(style.left!=='auto')layer.style.left='calc('+style.left+' + '+matrix.e+'px)';
        else if(style.right!=='auto')layer.style.right='calc('+style.right+' - '+matrix.e+'px)';
      }
      if(matrix.f){
        if(style.top!=='auto')layer.style.top='calc('+style.top+' + '+matrix.f+'px)';
        else if(style.bottom!=='auto')layer.style.bottom='calc('+style.bottom+' - '+matrix.f+'px)';
      }
      layer.style.transform='none';
    }
  }
  // overflowだけではviewport固定の子を切り抜けないため、明示したclip-pathを使う。
  // 波・斜め等のmask、アーチ・三角形等のclip-pathはそのまま残す。
  if(!style.clipPath||style.clipPath==='none'){
    var clip='inset(0 round '+(style.borderRadius||'0px')+')';
    layer.style.clipPath=clip;
    layer.style.webkitClipPath=clip;
  }
};
window.hexPrepareFixedBackgroundImages=function(){
  document.querySelectorAll('.hex-bg-patterns-layer').forEach(window.hexPrepareFixedBackgroundLayer);
};

function hexIsArticleDetail(params){
  var pageType=params.get('k')||params.get('page_type')||'';
  return /^(work_item|information_item|staffblog_item)$/.test(pageType);
}

/* 施工事例・お知らせ・ブログの詳細は親ページと同じヒーローを使う。 */
function hexShouldHidePageHero(){
  var params=new URLSearchParams(window.location.search);
  if(hexIsArticleDetail(params))return false;
  return ['id','page_no'].some(function(name){
    return /^\d+$/.test(params.get(name)||'');
  });
}
document.documentElement.classList.toggle('hex-article-page',hexShouldHidePageHero());

/* 標準固定フッターはCSSの読み込み前から隠す。ヘッダー表示後も解除しない。 */
(function(){
  if(document.getElementById('hex-standard-fixed-footer-guard'))return;
  var footerGuard=document.createElement('style');
  footerGuard.id='hex-standard-fixed-footer-guard';
  footerGuard.textContent='html body .gc_auto_frame_footer_fixed{display:none!important;visibility:hidden!important;pointer-events:none!important;}';
  (document.head||document.documentElement).appendChild(footerGuard);
})();

/* ページ移動・リロード時のCMSヘッダーを準備完了まで隠す。先頭復帰はリロード時だけ。 */
(function(){
  var navigation=window.performance&&window.performance.getEntriesByType
    ?window.performance.getEntriesByType('navigation')[0]:null;
  var reload=navigation?navigation.type==='reload':
    !!(window.performance&&window.performance.navigation&&window.performance.navigation.type===1);
  var root=document.documentElement;
  var headerGuard=document.createElement('style');
  headerGuard.textContent='html.hex-reload-header-pending .headermenu_type8,html.hex-reload-header-pending .bg_headermenu,html.hex-reload-header-pending .bg_contactbutton,html.hex-reload-header-pending .hex-header-sns{visibility:hidden!important;}';
  (document.head||root).appendChild(headerGuard);
  root.classList.add('hex-reload-header-pending');
  var headerLoaded=document.readyState==='complete';
  function revealHeaderWhenReady(){
    var pcMenu=document.querySelector('.bg_pc_menu .pc_menu');
    var infoReady=!pcMenu||window.innerWidth<=1200||!!pcMenu.querySelector('.hex-header-info');
    var fontsReady=!document.fonts||document.fonts.status==='loaded';
    if(!headerLoaded||root.dataset.hexHeaderMenuReady!=='1'||!infoReady||!fontsReady||
      getComputedStyle(root).getPropertyValue('--hex-header-style-ready').trim()!=='1'){
      setTimeout(revealHeaderWhenReady,16);return;
    }
    requestAnimationFrame(function(){requestAnimationFrame(function(){
      root.classList.remove('hex-reload-header-pending');headerGuard.remove();
    });});
  }
  window.addEventListener('load',function(){headerLoaded=true;},{once:true});
  revealHeaderWhenReady();
  if(!reload)return;
  var restoration=window.history.scrollRestoration;
  if('scrollRestoration' in window.history)window.history.scrollRestoration='manual';
  if(window.location.hash){
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
  }
  function resetScroll(){
    var motion=window.hexMotion;
    if(motion&&typeof motion.scrollTo==='function')motion.scrollTo(0,{immediate:true,force:true});
    else window.scrollTo({top:0,left:0,behavior:'instant'});
  }
  resetScroll();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',resetScroll,{once:true});
  window.addEventListener('load',resetScroll,{once:true});
  window.addEventListener('pageshow',function(event){
    if(event.persisted)return;
    resetScroll();
    requestAnimationFrame(function(){requestAnimationFrame(function(){
      resetScroll();
      if('scrollRestoration' in window.history)window.history.scrollRestoration=restoration;
    });});
  });
})();

/* =======================================
   定数定義
======================================= */
/* 環境設定 */
const HEX_HOSTS={
  PRODUCTION:[
    'hokuriku-ex.co.jp',
    'www.hokuriku-ex.co.jp'
  ],
  DEVELOPMENT:[
    '02sample28.hopweb.net'
  ]
};

/* URL設定 */
const HEX_URLS={
  RECRUIT:{
    PRODUCTION:'https://hokuriku-ex.co.jp/subsite/recruit/',
    DEVELOPMENT:'http://02sample28.hopweb.net/addon/gartencloud/ajax_gethtml_site_from_db.php?gc_design_set_ID=24'
  }
};

/* 現在の環境 */
const HEX_IS_PRODUCTION=HEX_HOSTS.PRODUCTION.indexOf(location.hostname)!==-1;

/* トップヒーロー：ファイル名だけの画像指定を、読み込んだJSと同じ環境へ向ける。 */
(function(){
  'use strict';
  var ownScript=document.currentScript;
  var base=HEX_IS_PRODUCTION
    ?'https://hokuriku-ex.github.io/hex-ui/'
    :'https://hokuriku-ex.github.io/hex-ui-dev/';
  if(ownScript&&ownScript.src){
    try{base=new URL('../',ownScript.src).href;}catch(error){}
  }
  var imageRoot=new URL('images/top-hero/',base).href;
  function resolve(file){
    file=(file||'').trim();
    // Keep the image basenames; only the format changes.
    file=file.replace(/^((?:left|right)_bottom0[1-4])\.png(?=[?#]|$)/i,'$1.webp');
    file=file.replace(/^(aluminum|pruning|sakan|block|supervisor|family)\.png(?=[?#]|$)/i,'$1.webp');
    file=file.replace(/^(aluminum|pruning|sakan|block|supervisor)\.webp(?=[?#]|$)/i,function(match,character){
      return character+'1.webp';
    });
    file=file.replace(/^exterior\.(?:png|webp)(?=[?#]|$)/i,'exterior02.webp');
    var sceneAsset=/^(plinth|house|drawing|exterior0[1-4]|(?:pave|wall|tree|underplant)0[1-3])\.(?:png|webp)(?=[?#]|$)/i;
    file=file.replace(sceneAsset,'$1.webp');
    /* 同名の短い旧画像がキャッシュに残っていても、延長版を読み込む。 */
    if(/^(?:left|right)_bottom04\.webp$/i.test(file))file+='?v=20261029-oriented';
    if(!/^[^/\\?#]+\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i.test(file))return null;
    var url=new URL(file,imageRoot);
    if(/^sakan1\.webp(?=[?#]|$)/i.test(file))url.searchParams.set('v','20261127-arm-frames-2');
    if(/^block1\.webp(?=[?#]|$)/i.test(file))url.searchParams.set('v','20261127-hammer-frames');
    if(/^supervisor1\.webp(?=[?#]|$)/i.test(file))url.searchParams.set('v','20261127-pointing-frames');
    if(/^aluminum1\.webp(?=[?#]|$)/i.test(file))url.searchParams.set('v','20261127-driver-frames');
    if(/^pruning1\.webp(?=[?#]|$)/i.test(file))url.searchParams.set('v','20261127-shears-frames');
    if(sceneAsset.test(file)){
      var version=/^(?:drawing|tree|underplant)/i.test(file)?'20261118-cropped':'20261118-restored';
      url.searchParams.set('v',version);
    }
    return url.href;
  }
  function prepare(){
    /* bottom04もHTMLに記載された画像だけを読み込む。 */
    document.querySelectorAll('.hex-hero-wrap img[src]').forEach(function(image){
      var url=resolve(image.getAttribute('src'));
      // 表示だけでなくCanvas/WebGL合成にも使うため、URL指定より先にCORSを設定する。
      if(!url){
        var current=image.getAttribute('src')||'';
        if(current.indexOf(imageRoot)===0){
          var filename=current.slice(imageRoot.length);
          url=/^(?:aluminum|pruning|sakan|block|supervisor)(?:\.png|1?\.webp)(?=[?#]|$)/i.test(filename)
            ?resolve(filename):current;
        }
      }
      if(url){
        if(image.crossOrigin!=='anonymous')image.crossOrigin='anonymous';
        /* 最初の模型表示に必要な大きいレイヤーを優先する。 */
        if(image.matches('.hex-hero-scene .hex-hero-layer')){
          image.fetchPriority='high';
        }
        if(image.getAttribute('src')!==url)image.setAttribute('src',url);
        /* ドット雲は輪郭マスクと固定pxの模様に分け、粒・間隔を拡縮しない。 */
        var dottedCloud=url.match(/\/(left_cloud02|right_cloud03)\.svg(?:[?#]|$)/i);
        if(dottedCloud&&image.classList.contains('hex-cloud')){
          var cloud=document.createElement('span');
          Array.from(image.attributes).forEach(function(attribute){
            if(!/^(src|alt|crossorigin|loading|decoding)$/i.test(attribute.name)){
              cloud.setAttribute(attribute.name,attribute.value);
            }
          });
          cloud.classList.add('hex-cloud--fixed-dots');
          cloud.setAttribute('aria-hidden','true');
          cloud.style.setProperty('--hex-cloud-dot-pitch','6.4px');
          cloud.style.setProperty('--hex-cloud-dot-radius','.9px');
          var maskUrl=new URL(dottedCloud[1]+'-mask.svg',imageRoot).href;
          cloud.style.maskImage='url("'+maskUrl+'")';
          cloud.style.webkitMaskImage='url("'+maskUrl+'")';
          image.replaceWith(cloud);
        }
      }
    });
    document.querySelectorAll('.hex-hero-wrap [style]').forEach(function(node){
      var background=node.style.getPropertyValue('background-image');
      var updated=background.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi,function(match,quote,file){
        var url=resolve(file);
        return url?'url("'+url+'")':match;
      });
      if(updated!==background){
        node.style.setProperty('background-image',updated,node.style.getPropertyPriority('background-image'));
      }
    });
  }
  prepare();
  if(document.readyState==='loading')hexReady(prepare);
})();

/* トップページセクション */
const HOME_SECTIONS={
  HOPWEB:'gc_auto_frame_home_0', /* 標準ヒーロー画像(非表示) */
  OPENING:'gc_auto_frame_home_1', /* 開幕アニメーション */
  HERO:'gc_auto_frame_home_2', /* オリジナルヒーロー画像 */
  WELCOME:'gc_auto_frame_home_3', /* Welcomeメッセージ */
  ABOUT:'gc_auto_frame_home_4', /* 私たちについて */
  PROCESS:'gc_auto_frame_home_5', /* ご依頼の流れ */
  SERVICE:'gc_auto_frame_home_6', /* サービス案内 */
  PICKUP:'gc_auto_frame_home_7', /* 注目アイテム */
  BANNER:'gc_auto_frame_home_8', /* バナー */
  NEWS_SECTION:'gc_auto_frame_home_9', /* お知らせセクション */
  NEWS:'gc_auto_frame_home_10', /* 重要なお知らせ */
  BLOG:'gc_auto_frame_home_11', /* スタッフブログ */
  RECRUIT:'gc_auto_frame_home_12', /* 採用情報 */
  MOVIE:'gc_auto_frame_home_13', /* プロモーション動画 */
  CONTACT:'gc_auto_frame_home_14', /* お問い合わせ */
  CALENDAR:'gc_auto_frame_home_15', /* 営業日カレンダー */
  AREA:'gc_auto_frame_home_16', /* 施工エリア */
  FOOTER:'gc_auto_frame_home_17', /* フッター */
  FIXED_FOOTER:'gc_auto_frame_home_18' /* 固定フッター */
};

/* トップページ交互背景対象 */
const HOME_DISPLAY_SECTIONS=[
  HOME_SECTIONS.WELCOME,
  HOME_SECTIONS.ABOUT,
  HOME_SECTIONS.PROCESS,
  HOME_SECTIONS.SERVICE,
  HOME_SECTIONS.PICKUP,
  HOME_SECTIONS.BANNER,
  HOME_SECTIONS.NEWS_SECTION,
  HOME_SECTIONS.RECRUIT,
  HOME_SECTIONS.MOVIE
];

/* トップページオーバーラップ対象
   登録したセクションの上部を、直前の表示コンテンツへ重ねる。
   PCは769px以上、SPは768px以下。端末ごとの配列で対象を指定する。
   重なる順番はHTMLの並び順に従う。
   お問い合わせは登録不要で個別に重ねる。フッターは通常表示。 */
const HOME_OVERLAP_SECTIONS={
  PC:[
    HOME_SECTIONS.ABOUT,
    HOME_SECTIONS.RECRUIT
  ],
  SP:[
    HOME_SECTIONS.ABOUT,
    HOME_SECTIONS.PROCESS,
    HOME_SECTIONS.SERVICE,
    HOME_SECTIONS.PICKUP,
    HOME_SECTIONS.BANNER,
    HOME_SECTIONS.NEWS_SECTION,
    HOME_SECTIONS.RECRUIT,
    HOME_SECTIONS.MOVIE
  ]
};

/* スマホ左右余白対象 */
const HOME_PADDING_SECTIONS=[
  HOME_SECTIONS.WELCOME,
  HOME_SECTIONS.ABOUT,
  HOME_SECTIONS.PROCESS,
  HOME_SECTIONS.SERVICE,
  HOME_SECTIONS.PICKUP,
  HOME_SECTIONS.BANNER,
  HOME_SECTIONS.NEWS_SECTION,
  HOME_SECTIONS.NEWS,
  HOME_SECTIONS.BLOG,
  HOME_SECTIONS.RECRUIT,
  HOME_SECTIONS.MOVIE
];

/* =======================================
   共通処理
======================================= */
/* DOM読込み完了後に実行 */
function hexReady(callback){
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',callback);
  }else{
    callback();
  }
}

/* ページ読込み完了後に実行 */
function hexLoad(callback){
  if(document.readyState==='complete'){
    callback();
  }else{
    window.addEventListener('load',callback);
  }
}

/* =======================================
   トップページ交互背景
======================================= */
hexLoad(function(){
  var count=0;

  HOME_DISPLAY_SECTIONS.forEach(function(sectionId){
    var section=document.getElementById(sectionId);
    if(!section)return;

    section.classList.remove('hex-home-bg-white','hex-home-bg-gray');

    if(count%2===1){
      section.classList.add('hex-home-bg-gray');
    }else{
      section.classList.add('hex-home-bg-white');
    }

    count++;
  });
});

/* =======================================
   トップページSP左右余白
======================================= */
hexLoad(function(){
  HOME_PADDING_SECTIONS.forEach(function(sectionId){
    var section=document.getElementById(sectionId);
    if(!section)return;

    /* 以前付けた外側のクラスを削除 */
    section.classList.remove('hex-home-side-padding');

    var contents=section.querySelectorAll(
      '.gc_auto_frame_spotitem_box'
    );

    contents.forEach(function(content){
      content.classList.add('hex-home-side-padding');
    });
  });
});

/* =======================================
   共通背景範囲指定（トップは創業セクション以降）
======================================= */
hexReady(function(){
  /* 背景画像：種類ごとに01〜30。欠番は種類ごとのリストへ追加する。 */
  var patternsRoot='https://hokuriku-ex.github.io/hex-ui-dev/images/background/';
  var backgroundImageTypes={
    patterns:{extension:'svg',excludedNumbers:[]},
    textures:{extension:'webp',excludedNumbers:[]}
  };
  function backgroundImageType(start){
    return (start.dataset.bgImagetype||'patterns').trim();
  }
  function validBackgroundImageFile(file,type){
    var config=backgroundImageTypes[type];
    return !!config&&/^(?:0[1-9]|[12][0-9]|30)$/.test(file.split('.')[0])&&
      file===file.split('.')[0]+'.'+config.extension;
  }
  var patternsImageChecks=Object.create(null);
  var patternsUsedFiles=new Set();
  /* 明示指定は先に確保し、後から初期化される範囲ともランダム柄を重複させない。 */
  document.querySelectorAll('.hex-bg-start[data-bg-image]').forEach(function(start){
    if(isFixedRoundBackgroundSection(start))return;
    var file=(start.dataset.bgImage||'').trim();
    var type=backgroundImageType(start);
    if(validBackgroundImageFile(file,type))patternsUsedFiles.add(type+'/'+file);
  });
  function checkHatchingImage(file,type){
    var key=type+'/'+file;
    if(patternsImageChecks[key])return patternsImageChecks[key];
    patternsImageChecks[key]=new Promise(function(resolve){
      var image=new Image(),done=false;
      var timer=setTimeout(function(){finish(false);},5000);
      function finish(ok){
        if(done)return;done=true;clearTimeout(timer);
        image.onload=null;image.onerror=null;
        resolve(ok?patternsRoot+key:null);
      }
      image.onload=function(){finish(true);};
      image.onerror=function(){finish(false);};
      image.src=patternsRoot+key;
    });
    return patternsImageChecks[key];
  }
  /* 背景面の形状を複製し、その内側へSVGマスクまたはテクスチャーを描画する。 */
  function syncHatchingMasks(){
    document.querySelectorAll('.hex-bg-has-patterns,.hex-bg-spacer-patterns').forEach(function(owner){
      var range=owner.classList.contains('hex-bg-has-patterns');
      var surfaces=range?['before','after']:['before'];
      surfaces.forEach(function(surface){
        var key='hex-bg-patterns-layer-'+surface;
        var layer=Array.from(owner.children).find(function(child){return child.classList.contains(key);});
        var style=getComputedStyle(owner,'::'+surface);
        if(style.content==='none'||style.display==='none'){
          if(layer)layer.remove();return;
        }
        if(!layer){
          layer=document.createElement('span');
          layer.className='hex-bg-patterns-layer '+key;
          layer.setAttribute('aria-hidden','true');
          var ink=document.createElement('span');
          ink.className='hex-bg-patterns-ink';
          layer.appendChild(ink);owner.appendChild(layer);
        }
        layer.classList.toggle('hex-bg-texture-layer',owner.classList.contains('hex-bg-image-textures'));
        ['top','right','bottom','left','width','height','transform','border-radius','clip-path',
          '-webkit-mask-image','-webkit-mask-size','-webkit-mask-position','-webkit-mask-repeat',
          'mask-image','mask-size','mask-position','mask-repeat'].forEach(function(property){
          layer.style.setProperty(property,style.getPropertyValue(property));
        });
        /* CSSのborderで作る下端の三角形も、同じ領域に切り抜く。 */
        var borderTop=parseFloat(style.borderTopWidth)||0;
        var borderLeft=parseFloat(style.borderLeftWidth)||0;
        var borderRight=parseFloat(style.borderRightWidth)||0;
        if(parseFloat(style.height)===0&&borderTop>0&&borderLeft+borderRight>0){
          layer.style.top='auto';layer.style.width=(borderLeft+borderRight)+'px';
          layer.style.height=borderTop+'px';layer.style.clipPath='polygon(0 0,100% 0,50% 100%)';
        }
        window.hexPrepareFixedBackgroundLayer(layer);
      });
    });
  }
  /* 背景色の幕にも同じ柄を描き、幕の濃度が上がっても柄を残す。
     元の柄と幕の柄を同じ位置・色・濃度でクロスフェードする。 */
  window.hexSyncHatchingVeils=function(){
    document.querySelectorAll('.hex-rise-veil').forEach(function(veil){
      var item=veil.parentElement;
      if(!item)return;
      var node=Array.from(item.children).find(function(child){return child!==veil;});
      if(!node)return;
      var owners=Array.from(node.querySelectorAll('.hex-bg-has-patterns,.hex-bg-spacer-patterns'));
      if(node.matches('.hex-bg-has-patterns,.hex-bg-spacer-patterns'))owners.unshift(node);
      var origin=veil.getBoundingClientRect();
      var groups=owners.map(function(owner){
        var layers=Array.from(owner.children).filter(function(child){
          return child.classList.contains('hex-bg-patterns-layer');
        });
        if(!layers.length||getComputedStyle(owner).display==='none')return null;
        var rect=owner.getBoundingClientRect(),style=getComputedStyle(owner);
        var group=document.createElement('span');
        group.className='hex-rise-veil-patterns';
        group.setAttribute('aria-hidden','true');
        group.style.left=(rect.left-origin.left)+'px';
        group.style.top=(rect.top-origin.top)+'px';
        group.style.width=rect.width+'px';group.style.height=rect.height+'px';
        ['image','color','size','opacity'].forEach(function(name){
          var property='--hex-bg-patterns-'+name,value=style.getPropertyValue(property).trim();
          if(value)group.style.setProperty(property,value);
        });
        layers.forEach(function(layer){group.appendChild(layer.cloneNode(true));});
        return group;
      });
      veil.querySelectorAll('.hex-rise-veil-patterns').forEach(function(group){group.remove();});
      groups.forEach(function(group){if(group)veil.appendChild(group);});
    });
    if(window.hexPrepareFixedBackgroundImages)window.hexPrepareFixedBackgroundImages();
  };
  function syncHatchingSpacers(){
    document.querySelectorAll('.hex-overlap-spacer').forEach(function(spacer){
      /* 範囲内は親の背景をそのまま見せ、柄の二重描画を避ける。 */
      if(spacer.closest('.hex-bg-range'))return;
      var owner=spacer.parentElement,ranges=[];
      while(owner&&owner!==document.body){
        ranges=Array.from(owner.querySelectorAll('.hex-bg-range')).filter(function(range){
          return !!(range.compareDocumentPosition(spacer)&4);
        });
        if(ranges.length||owner.matches('[id^="gc_auto_frame_"],.content_body'))break;
        owner=owner.parentElement;
      }
      var source=ranges.length?ranges[ranges.length-1]:null;
      var image=source&&source.style.getPropertyValue('--hex-bg-patterns-image');
      if(!image){
        spacer.classList.remove('hex-bg-spacer-patterns');
        spacer.classList.remove('hex-bg-image-textures');
        spacer.style.removeProperty('--hex-bg-patterns-image');
        spacer.style.removeProperty('--hex-bg-patterns-color');
        spacer.style.removeProperty('--hex-bg-patterns-opacity');
        return;
      }
      spacer.classList.toggle('hex-bg-image-textures',source.classList.contains('hex-bg-image-textures'));
      spacer.style.setProperty('--hex-bg-patterns-image',image);
      spacer.style.setProperty('--hex-bg-patterns-color',
        getComputedStyle(source).getPropertyValue('--hex-bg-patterns-color').trim()||'#203459');
      spacer.style.setProperty('--hex-bg-patterns-opacity',
        getComputedStyle(source).getPropertyValue('--hex-bg-patterns-opacity').trim()||'1');
      spacer.style.setProperty('--hex-bg-patterns-base-color',
        getComputedStyle(source).getPropertyValue('--hex-bg-range-color').trim()||'#fff');
      spacer.classList.add('hex-bg-spacer-patterns');
    });
    syncHatchingMasks();
    window.hexSyncHatchingVeils();
    if(window.hexSyncOverlapCornerImages)window.hexSyncOverlapCornerImages();
    if(window.hexPrepareFixedBackgroundImages)window.hexPrepareFixedBackgroundImages();
  }
  window.addEventListener('hex:viewport-resize',syncHatchingSpacers,{passive:true});
  window.addEventListener('load',syncHatchingSpacers,{once:true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(syncHatchingSpacers);
  function applyBackgroundHatching(wrapper,start){
    var value=(start.dataset.bgImage||'').trim();
    if(!value)return;
    var type=backgroundImageType(start),config=backgroundImageTypes[type];
    if(!config)return;
    var imageColor=(start.dataset.bgImagecolor||'').trim();
    if(type==='patterns'&&imageColor&&CSS.supports('color',imageColor)){
      wrapper.style.setProperty('--hex-bg-patterns-color',imageColor);
    }
    var imageOpacity=(start.dataset.bgImageopacity||'').trim();
    if(/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(imageOpacity)){
      var opacity=Number(imageOpacity);
      if(opacity>=0&&opacity<=1){
        wrapper.style.setProperty('--hex-bg-patterns-opacity',String(opacity));
      }
    }
    var random=value==='random';
    var candidates=[];
    if(random){
      for(var number=1;number<=30;number++){
        if(config.excludedNumbers.indexOf(number)===-1)candidates.push(String(number).padStart(2,'0')+'.'+config.extension);
      }
      for(var i=candidates.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1)),temp=candidates[i];
        candidates[i]=candidates[j];candidates[j]=temp;
      }
    }else if(validBackgroundImageFile(value,type)){
      candidates=[value];
    }else{return;}
    var cursor=0;
    function attempt(){
      while(cursor<candidates.length&&random&&patternsUsedFiles.has(type+'/'+candidates[cursor]))cursor++;
      if(cursor>=candidates.length)return;
      var file=candidates[cursor++];
      checkHatchingImage(file,type).then(function(url){
        /* 並行ロード中に他の範囲で選ばれた画像も、確定前に再確認する。 */
        if(!url||(random&&patternsUsedFiles.has(type+'/'+file))){attempt();return;}
        patternsUsedFiles.add(type+'/'+file);
        wrapper.classList.toggle('hex-bg-image-textures',type==='textures');
        wrapper.style.setProperty('--hex-bg-patterns-image','url("'+url+'")');
        wrapper.classList.add('hex-bg-has-patterns');
        syncHatchingSpacers();
      });
    }
    attempt();
  }
  /* 既存形状の登録リスト。明示指定は抽選・使用済み判定から除外する。 */
  var backgroundShapes=[
    'hex-bg-curve-top',
    'hex-bg-curve-bottom',
    'hex-bg-arrow',
    'hex-bg-wave-large',
    'hex-bg-wave-large-left',
    'hex-bg-wave-large-right',
    'hex-bg-wave-medium',
    'hex-bg-wave-small',
    'hex-bg-round-top',
    'hex-bg-slant-left',
    'hex-bg-slant-right',
    'hex-bg-triangle-medium',
    'hex-bg-triangle-small'
  ];
  /* 曲線系の候補から抽選。候補を一巡するまでは重複しない。 */
  var backgroundRandomCandidates=[
    'hex-bg-wave-large-left',
    'hex-bg-wave-large-right',
    'hex-bg-wave-medium',
    'hex-bg-wave-small'
  ];
  var backgroundShapeBag=[];
  var previousBackgroundEndShape=null;
  function drawBackgroundShape(){
    var candidates=backgroundRandomCandidates.filter(function(shape,index,list){
      return backgroundShapes.indexOf(shape)!==-1&&list.indexOf(shape)===index;
    });
    if(!candidates.length)return null;
    backgroundShapeBag=backgroundShapeBag.filter(function(shape){return candidates.indexOf(shape)!==-1;});
    if(!backgroundShapeBag.length)backgroundShapeBag=candidates.slice();
    return backgroundShapeBag.splice(Math.floor(Math.random()*backgroundShapeBag.length),1)[0];
  }
  function applyRandomBackgroundShape(wrapper){
    if(!wrapper.classList.contains('hex-bg-random'))return;
    /* 明示指定は抽選せず、抽選袋からも取り除かない。 */
    if(backgroundShapes.some(function(shape){return wrapper.classList.contains(shape);}))return;
    var shape=drawBackgroundShape();if(shape)wrapper.classList.add(shape);
  }
  /* トップはCMSセクション単位で範囲を作り、既存のsticky境界を移動させない。 */
  function homeBackgroundSection(marker){
    var frame=marker.closest('[id^="gc_auto_frame_home_"]');
    if(!frame)return null;
    var match=/^gc_auto_frame_home_(\d+)$/.exec(frame.id);
    return match&&Number(match[1])>=4&&Number(match[1])<=17?frame:null;
  }
  /* お問い合わせ・フッターは範囲マーカーを使わず、既存の固定角丸を維持する。 */
  function isFixedRoundBackgroundSection(marker){
    if(marker.closest('.hex-contact-section,.gc_auto_frame_footer,.hex-footer-frame'))return true;
    var frame=marker.closest('[id^="gc_auto_frame_home_"]');
    if(frame&&(frame.id===HOME_SECTIONS.CONTACT||frame.id===HOME_SECTIONS.FOOTER))return true;
    var section=marker.closest('[id^="gc_auto_frame_"],.content');
    return !!(section&&section.querySelector('.hex-contact-section,.gc_auto_frame_footer,.hex-footer-frame'));
  }
  function backgroundMarkerScope(marker){
    if(isFixedRoundBackgroundSection(marker))return null;
    var home=marker.closest('[id^="gc_auto_frame_home_"]');
    if(home){
      var section=homeBackgroundSection(marker);
      if(!section)return null;
      var content=marker.closest('.gc_auto_frame_spotitem_body');
      return content&&section.contains(content)?content:section;
    }
    return marker.closest('.content_body');
  }
  function findBackgroundEnd(start,body){
    var markers=Array.from(body.querySelectorAll('.hex-bg-start,.hex-bg-end'))
      .filter(function(marker){return backgroundMarkerScope(marker)===body;});
    var index=markers.indexOf(start);
    if(index===-1)return null;
    for(var i=index+1;i<markers.length;i++){
      if(markers[i].classList.contains('hex-bg-start'))return null;
      if(markers[i].classList.contains('hex-bg-end'))return markers[i];
    }
    return null;
  }
  function backgroundMarkerClasses(marker){
    var classes=(marker.dataset.bgClass||'').split(/\s+/).filter(Boolean);
    // data-bg-classに加え、マーカーへの直接の形状クラス指定にも対応する。
    Array.from(marker.classList).forEach(function(className){
      if((backgroundShapes.indexOf(className)!==-1||className==='hex-bg-random')&&classes.indexOf(className)===-1)classes.push(className);
    });
    return classes;
  }
  function isBackgroundShape(className){return backgroundShapes.indexOf(className)!==-1||className==='hex-bg-random';}
  function selectBackgroundShape(classes){
    var explicit=classes.find(function(className){return backgroundShapes.indexOf(className)!==-1;});
    return explicit||(classes.indexOf('hex-bg-random')!==-1?drawBackgroundShape():null);
  }
  function applyBackgroundDecoration(wrapper,start,end){
    var upper=backgroundMarkerClasses(start),lower=backgroundMarkerClasses(end);
    // 優先は隣接範囲の境界に対して判定。同じ範囲の上端・下端は両方使用できる。
    var upperShape=previousBackgroundEndShape?null:selectBackgroundShape(upper);
    var lowerShape=selectBackgroundShape(lower);
    upper.filter(function(className){return !isBackgroundShape(className);}).forEach(function(className){wrapper.classList.add(className);});
    if(upperShape){wrapper.classList.add(upperShape);wrapper.classList.add('hex-bg-decoration-start');}
    if(lowerShape){
      wrapper.classList.add(lowerShape.replace('hex-bg-','hex-bg-lower-'));
      wrapper.classList.add('hex-bg-has-lower-decoration');
    }
    if(upperShape||lowerShape)wrapper.classList.add('hex-bg-has-decoration');
    if((upperShape&&upper.indexOf('hex-bg-random')!==-1)||(lowerShape&&lower.indexOf('hex-bg-random')!==-1))wrapper.classList.add('hex-bg-random');
    previousBackgroundEndShape=lowerShape;
  }
  document.querySelectorAll('.hex-bg-start').forEach(function(start){
    var body=backgroundMarkerScope(start);
    if(!body)return;

    var end=findBackgroundEnd(start,body);
    if(!end)return;

    // 同一HTMLパーツ内の開始・終了も扱えるよう、両方を含む親を基準にする。
    var parent=start.parentElement;
    while(parent&&!parent.contains(end))parent=parent.parentElement;
    if(!parent||!body.contains(parent)&&parent!==body)return;
    var startBlock=start,endBlock=end;
    while(startBlock.parentElement!==parent)startBlock=startBlock.parentElement;
    while(endBlock.parentElement!==parent)endBlock=endBlock.parentElement;

    var color=start.dataset.bgColor || '#fff';
    var wrapper=document.createElement('div');

    wrapper.className='hex-bg-range';
    if(start.dataset.borderColor)wrapper.dataset.borderColor=start.dataset.borderColor;
    if(start.dataset.bgVehicle)wrapper.dataset.bgVehicle=start.dataset.bgVehicle;
    var homeSection=homeBackgroundSection(start);
    if(homeSection){
      wrapper.classList.add('hex-home-bg-range');
    }
    if(homeSection){
      homeSection.classList.add('hex-home-has-bg-range');
      if(!homeSection._hexHomeFirstBackgroundRange){
        homeSection._hexHomeFirstBackgroundRange=wrapper;
        homeSection.style.setProperty('--hex-home-section-bg',color);
      }
      homeSection.style.setProperty('--hex-home-range-end-bg',color);
    }


    applyBackgroundDecoration(wrapper,start,end);
    applyBackgroundHatching(wrapper,start);

    wrapper.style.setProperty(
      '--hex-bg-range-color',
      color
    );

    parent.insertBefore(wrapper,startBlock.nextSibling);

    var current=wrapper.nextSibling;

    while(current && current!==endBlock){
      var next=current.nextSibling;
      wrapper.appendChild(current);
      current=next;
    }

    startBlock.style.display='none';
    endBlock.style.display='none';
    if(!wrapper.textContent.trim()&&wrapper.getBoundingClientRect().height<1)wrapper.classList.add('hex-bg-empty');
  });
  syncHatchingSpacers();
  // 下端の▼は次の.contentへ突出するため、内側の疑似要素だけでなく親の重なり順も確保する。
  // ▼付きセクションが連続しても、前の下端が後の背景に隠れないよう前から高い値を割り当てる。
  var backgroundContents=Array.from(document.querySelectorAll('.content'));
  backgroundContents.forEach(function(content,index){
    if(!content.querySelectorAll('.hex-bg-lower-arrow').length)return;
    content.classList.add('hex-bg-lower-decoration-layer');
    content.style.setProperty('--hex-bg-decoration-layer',String(backgroundContents.length-index+2));
  });
});

/* =======================================
   URLアンカー補正
======================================= */
hexReady(function(){
  var hash=location.hash;
  var anchor='';
  var offset=160;
  var count=0;

  if(hexHistoryNavigation){
    if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
    return;
  }
  var incomingPage=!!(window.hexPageTransition&&window.hexPageTransition.incoming);
  if(!hash&&!incomingPage)return;

  try{anchor=decodeURIComponent(hash.replace('#',''));}
  catch(error){anchor=hash.replace('#','');}

  /* アンカーなしの内部遷移は先頭へ。topは以前の指定との互換用。 */
  if(anchor==='top'||!anchor&&incomingPage){
    function showPageTop(){
      if(document.querySelector('.hex-page-hero[aria-busy="true"]')){
        setTimeout(showPageTop,100);
        return;
      }
      if(window.hexMotion&&typeof window.hexMotion.scrollTo==='function'){
        window.hexMotion.scrollTo(0,{immediate:true,force:true});
      }else{
        window.scrollTo({top:0,left:0,behavior:'instant'});
      }
      if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
    }
    showPageTop();
    return;
  }

  /* 共通アンカーナビがあるページは、ナビ側のLenis処理へ任せる */
  if(document.querySelector('.hex-home-anchor-source,.hex-anchor-source'))return;

  function scrollToAnchor(){
    var target=null;
    var top=0;

    if(document.querySelector('.hex-page-hero[aria-busy="true"]')){
      setTimeout(scrollToAnchor,100);
      return;
    }
    target=document.getElementById(anchor);

    if(!target){
      target=document.querySelector('a[name="'+anchor+'"]');
    }

    if(!target){
      count++;
      if(count<10){
        setTimeout(scrollToAnchor,300);
      }
      return;
    }

    top=target.getBoundingClientRect().top+window.pageYOffset-offset;

    window.scrollTo({
      top:top,
      behavior:window.hexPageTransition&&window.hexPageTransition.incoming?'instant':'smooth'
    });
    if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
  }

  setTimeout(scrollToAnchor,500);
});

/* =======================================
   共通アンカーナビ
======================================= */
hexLoad(function(){
  setTimeout(function(){
    hexInitAnchorNav();
  },200);
});
/* トップのナビ背景：CMS外枠ではなく次セクションの先頭範囲を優先する。 */
function hexHomeAnchorBackgroundColor(section){
  if(!section)return '#fafafa';
  function solid(value){
    return !!value&&value!=='transparent'&&
      !/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(value);
  }
  var ranges=Array.from(section.querySelectorAll('.hex-bg-range')).filter(function(range){
    return range.closest('[id^="gc_auto_frame_home_"]')===section&&
      getComputedStyle(range).display!=='none'&&range.getBoundingClientRect().height>0;
  });
  if(ranges.length){
    var style=getComputedStyle(ranges[0]);
    var color=style.getPropertyValue('--hex-bg-range-color').trim();
    if(solid(color))return color;
    if(solid(style.backgroundColor))return style.backgroundColor;
  }
  /* 共通背景の初期化前にも、開始マーカーの明示色を読めるようにする。 */
  var marker=section.querySelector('.hex-bg-start[data-bg-color]');
  if(marker&&solid((marker.dataset.bgColor||'').trim()))return marker.dataset.bgColor.trim();
  var sectionStyle=getComputedStyle(section);
  var sectionColor=sectionStyle.getPropertyValue('--hex-home-section-bg').trim();
  if(solid(sectionColor))return sectionColor;
  if(solid(sectionStyle.backgroundColor))return sectionStyle.backgroundColor;
  var surfaces=Array.from(section.querySelectorAll('.background_color,.backgroundcolor_auto,.backgroundcolor_white'));
  for(var i=0;i<surfaces.length;i++){
    var surface=getComputedStyle(surfaces[i]);
    if(surface.display!=='none'&&solid(surface.backgroundColor))return surface.backgroundColor;
  }
  return '#fafafa';
}
/* トップのナビはCMSの登録階層に依存せずヒーロー下端へ配置する。 */
function hexPrepareHomeAnchorNav(source){
  var sticky=document.querySelector('.hex-hero-wrap .hex-hero-sticky');
  if(!source||!sticky)return null;
  var panel=document.querySelector('.hex-home-anchor-panel');
  if(!panel){
    panel=document.createElement('div');
    panel.className='hex-home-anchor-panel hex-motion-auto-off';
  }
  panel.classList.add('is-hero-anchor','is-welcome-end-hidden');
  sticky.appendChild(panel);
  panel.appendChild(source);
  return panel;
}
/* 端末別指定 > 共通指定 > 既定値(true)。SP境界は既存演出と同じ768px。 */
function hexAnchorStickyEnabled(source){
  var value=source.getAttribute(window.innerWidth<=768?'data-sticky-sp':'data-sticky-pc');
  if(value===null||!value.trim())value=source.getAttribute('data-sticky');
  return String(value||'true').trim().toLowerCase()!=='false';
}
/* スクロールバーがナビ外へ出る設定でも、描画される最下端を測る。 */
function hexAnchorVisualBottom(element){
  var bottom=element.getBoundingClientRect().bottom;
  var bar=element.querySelector('.hex-anchor-scrollbar.is-visible');
  if(bar&&getComputedStyle(bar).display!=='none'){
    bottom=Math.max(bottom,bar.getBoundingClientRect().bottom);
  }
  return bottom;
}
// Temporary performance isolation: do not initialize the home anchor nav.
var HEX_HOME_ANCHOR_ENABLED=true;
function hexInitAnchorNav(){
  var source=document.querySelector('.hex-home-anchor-source')||document.querySelector('.hex-anchor-source');
  if(!source||source._hexAnchorNav)return;
  if(!HEX_HOME_ANCHOR_ENABLED&&source.classList.contains('hex-home-anchor-source')){
    if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
    return;
  }
  var anchorStickyEnabled=hexAnchorStickyEnabled(source);
  var homePanel=source.classList.contains('hex-home-anchor-source')?hexPrepareHomeAnchorNav(source):null;
  var text=source.textContent||'';
  if(!text)return;
  var titles=text.split('|').map(function(item){
    return item.trim();
  }).filter(function(item){
    return item!=='';
  });
  if(!titles.length)return;
  var targets=document.querySelectorAll('h2, .hex-anchor-target');
  if(!targets.length&&!homePanel)return;
  var nav=document.createElement('div');
  nav.className='hex-anchor-nav';
  nav.dataset.sticky=anchorStickyEnabled?'true':'false';
  if(homePanel)nav.classList.add('hex-home-anchor-nav');
  if(source.id==='hex-anchor-auto-page'){
    nav.classList.add('hex-anchor-nav-auto-page');
  }
  var list=document.createElement('div');
  list.className='hex-anchor-nav-list';
  var pairs=[];
  var currentAnchorTarget=null;
  var hashAnchorTarget=null;
  var hashAnchorStarted=false;
  var activeAnchorLink=null;

  function getAnchorGsap(){
    if(window.hexMotion&&window.hexMotion.gsap){
      return window.hexMotion.gsap;
    }

    return window.gsap||null;
  }

  function canAnimateAnchorNav(){
    return !(
      window.matchMedia&&
      window.matchMedia(
        '(prefers-reduced-motion:reduce)'
      ).matches
    );
  }

  function animateFixedAnchorNav(){
    var gsap=getAnchorGsap();

    if(!gsap||!canAnimateAnchorNav()){
      return;
    }

    if(nav.hexFixedTween){
      nav.hexFixedTween.kill();
    }

    if(nav.hexUnfixTween){
      nav.hexUnfixTween.kill();
      nav.hexUnfixTween=null;
    }

    nav.hexFixedTween=gsap.timeline({
      onComplete:function(){
        gsap.set(nav,{
          clearProps:'opacity,visibility'
        });
        gsap.set(list,{
          clearProps:'transform'
        });
        nav.hexFixedTween=null;
      }
    });

    nav.hexFixedTween.fromTo(
      nav,
      {autoAlpha:0},
      {
        autoAlpha:1,
        duration:.34,
        ease:'power2.out'
      },
      0
    ).fromTo(
      list,
      {y:-14},
      {
        y:0,
        duration:.48,
        ease:'power3.out'
      },
      0
    );
  }

  function clearFixedAnchorAnimation(){
    var gsap=getAnchorGsap();

    if(!gsap){
      return;
    }

    if(nav.hexFixedTween){
      nav.hexFixedTween.kill();
      nav.hexFixedTween=null;
    }

    if(nav.hexUnfixTween){
      nav.hexUnfixTween.kill();
      nav.hexUnfixTween=null;
    }

    gsap.set(nav,{
      clearProps:'opacity,visibility'
    });
    gsap.set(list,{
      clearProps:'transform'
    });
  }

  function animateAnchorNavUnfix(onComplete){
    var gsap=getAnchorGsap();

    if(!gsap||!canAnimateAnchorNav()){
      onComplete();
      return;
    }

    if(nav.hexFixedTween){
      nav.hexFixedTween.kill();
      nav.hexFixedTween=null;
    }

    if(nav.hexUnfixTween){
      return;
    }

    nav.hexUnfixTween=gsap.timeline({
      onComplete:function(){
        nav.hexUnfixTween=null;
        onComplete();
      }
    });

    nav.hexUnfixTween.to(
      nav,
      {
        autoAlpha:0,
        duration:.28,
        ease:'power2.in'
      },
      0
    ).to(
      list,
      {
        y:-12,
        duration:.32,
        ease:'power2.in'
      },
      0
    );
  }

  function restoreFixedAnchorNav(){
    var gsap=getAnchorGsap();

    if(!gsap){
      return;
    }

    if(nav.hexUnfixTween){
      nav.hexUnfixTween.kill();
      nav.hexUnfixTween=null;
    }

    if(nav.hexFixedTween){
      nav.hexFixedTween.kill();
    }

    nav.hexFixedTween=gsap.timeline({
      onComplete:function(){
        gsap.set(nav,{
          clearProps:'opacity,visibility'
        });
        gsap.set(list,{
          clearProps:'transform'
        });
        nav.hexFixedTween=null;
      }
    });

    nav.hexFixedTween.to(
      nav,
      {
        autoAlpha:1,
        duration:.22,
        ease:'power2.out'
      },
      0
    ).to(
      list,
      {
        y:0,
        duration:.28,
        ease:'power2.out'
      },
      0
    );
  }

  function animateAnchorLinkColor(link,fromColor){
    var gsap=getAnchorGsap();
    var toColor;
    var state;
    var interpolate;
    var tween;

    if(!link||!gsap||!canAnimateAnchorNav()){
      return;
    }

    toColor=getComputedStyle(link).color;

    if(link.hexColorTween){
      link.hexColorTween.kill();
      link.hexColorTween=null;
    }

    state={progress:0};
    interpolate=gsap.utils.interpolate(
      fromColor,
      toColor
    );

    link.style.setProperty(
      'color',
      fromColor,
      'important'
    );

    tween=gsap.to(state,{
      progress:1,
      duration:.38,
      ease:'power2.out',
      overwrite:true,
      onUpdate:function(){
        link.style.setProperty(
          'color',
          interpolate(state.progress),
          'important'
        );
      },
      onComplete:function(){
        if(link.hexColorTween===tween){
          link.style.removeProperty('color');
          link.hexColorTween=null;
        }
      }
    });

    link.hexColorTween=tween;
  }

  var anchorTouching=false,anchorRefreshPending=false;
  function moveAnchorList(targetLeft){
    if(anchorTouching)return;
    var gsap=getAnchorGsap();

    if(gsap&&canAnimateAnchorNav()){
      gsap.to(anchorList,{
        scrollLeft:targetLeft,
        duration:.55,
        ease:'power3.out',
        overwrite:'auto'
      });
      return;
    }

    anchorList.scrollTo({
      left:targetLeft,
      behavior:'auto'
    });
  }

  function hexAnchorEasing(progress){
    return Math.min(
      1,
      1.001-Math.pow(2,-10*progress)
    );
  }

  var anchorShapeCache=new WeakMap();
  function anchorShapeClearance(target){
    if(!window.hexOverlapAnchor)return 0;
    if(!anchorShapeCache.has(target))anchorShapeCache.set(target,window.hexOverlapAnchor.shapeClearance(target));
    return anchorShapeCache.get(target);
  }
  function anchorDocumentTop(target){
    var sticky=target.closest('.hex-rise-sticky');
    return sticky
      ?sticky.parentElement.getBoundingClientRect().top+window.pageYOffset+
        target.getBoundingClientRect().top-sticky.getBoundingClientRect().top
      :target.getBoundingClientRect().top+window.pageYOffset;
  }
  function scrollToAnchorTarget(target,fromHero){
    var offset=getHexAnchorOffset();
    if(window.hexOverlapAnchor){
      window.hexOverlapAnchor.cancelSnap();
    }
    var startsBeforeFixed=
      !nav.classList.contains('is-fixed');

    /*
     * 初回は移動途中でナビが通常配置から固定配置へ変わる。
     * その切り替えによる基準位置の変化を、開始前に相殺する。
     */
    if(anchorStickyEnabled&&startsBeforeFixed){
      offset+=getHexAnchorHeaderHeight();
    }else if(anchorStickyEnabled){
      // 固定済みナビでは、ナビ一段分の余白を追加して下で停止する。
      offset+=getHexAnchorFixedHeight();
    }

    // 再計測は座標取得前に実行。固定中の表示位置を移動先に使わない。
    if(window.hexMotion&&typeof window.hexMotion.refreshLayout==='function'){
      window.hexMotion.refreshLayout();
    }
    if(window.hexOverlapAnchor){
      anchorShapeCache.delete(target);
      offset+=anchorShapeClearance(target);
    }
    var targetTop=anchorDocumentTop(target)-offset;
    var distance=Math.abs(
      window.pageYOffset-targetTop
    );
    var duration=Math.min(
      1.35,
      Math.max(.8,.8+distance/4000)
    );
    var reducedMotion=
      window.matchMedia&&
      window.matchMedia(
        '(prefers-reduced-motion:reduce)'
      ).matches;
    /* 元画面の下で移動を終え、丸演出中にスクロールを続けない。 */
    if(window.hexPageTransition&&window.hexPageTransition.incoming&&
      (!fromHero||document.documentElement.classList.contains('hex-page-handoff-active')))reducedMotion=true;

    if(
      window.hexMotion&&
      typeof window.hexMotion.scrollTo==='function'
    ){
      window.hexMotion.scrollTo(targetTop,{
        offset:0,
        duration:duration,
        easing:fromHero?function(progress){return progress*progress*(3-2*progress);}:hexAnchorEasing,
        immediate:reducedMotion,
        lock:false,
        force:true
      });
      return;
    }

    /* ライブラリ読込み前だけブラウザ標準へフォールバック */
    window.scrollTo({
      top:targetTop,
      behavior:reducedMotion?'auto':'smooth'
    });
  }

  if(location.hash){
    try{
      hashAnchorTarget=document.getElementById(
        decodeURIComponent(location.hash.substring(1))
      );
    }catch(e){}
  }

  titles.forEach(function(title,index){
    var welcomeEntry=!!homePanel&&index===0;
    var target=welcomeEntry?document.querySelector('.hex-welcome-wrap'):null;
      targets.forEach(function(h2){
        if(target)return;
        if(h2.offsetParent===null)return;

        var targetText=(h2.getAttribute('data-staff-department')||h2.textContent||'').trim();
        var targetId=(h2.id||'').trim();

        if(targetText===title||targetId===title){
          target=h2;
        }
      });
    if(!target)return;
    if(!target.id){
      target.id='hex-anchor-'+title.replace(/\s+/g,'-').replace(/[^\w\-ぁ-んァ-ヶ一-龯]/g,'');
    }
    var link=document.createElement(welcomeEntry?'button':'a');
    link.className='hex-anchor-nav-link';
    if(welcomeEntry){
      link.type='button';
      link.classList.add('hex-home-welcome-trigger');
    }else{
      link.href='#'+target.id;
    }
    link.textContent=title;

    link.addEventListener('click',async function(e){
      e.preventDefault();

      if(welcomeEntry){
        e.stopPropagation();
        if(window.hexHero&&window.hexHero.openWelcome)window.hexHero.openWelcome();
        return;
      }
      var fromHero=!!(homePanel&&homePanel.classList.contains('is-hero-anchor'));
      if(homePanel&&window.hexHero&&window.hexHero.leaveForAnchor){
        await window.hexHero.leaveForAnchor();
        /* WELCOMEの高さ変更を外側のsticky枠にも反映してから着地点を読む。 */
        if(window.hexOverlapAnchor&&window.hexOverlapAnchor.refreshLayout){
          window.hexOverlapAnchor.refreshLayout();
        }
      }
      currentAnchorTarget=target;
      scrollToAnchorTarget(target,fromHero);
    });
    list.appendChild(link);
    pairs.push({
      target:target,
      link:link
    });
  });

  /*
   * 別ページから来た時点では、動的生成された見出しに
   * まだIDが付いていない場合があるため、ナビ生成後に再解決する。
   * #hex-anchor-アクセス と #アクセス の両形式に対応。
   */
  if(location.hash&&!hashAnchorTarget){
    var hashValue='';
    var hashTitle='';

    try{
      hashValue=decodeURIComponent(
        location.hash.substring(1)
      );
    }catch(error){
      hashValue=location.hash.substring(1);
    }

    hashTitle=hashValue.replace(/^hex-anchor-/,'');
    hashAnchorTarget=document.getElementById(hashValue);

    if(!hashAnchorTarget){
      pairs.some(function(pair){
        var pairTitle=(pair.link.textContent||'').trim();

        if(
          pair.target.id===hashValue||
          pairTitle===hashValue||
          pairTitle===hashTitle
        ){
          hashAnchorTarget=pair.target;
          return true;
        }

        return false;
      });
    }
  }

  if(!list.children.length)return;
  nav.appendChild(list);
  source.parentNode.insertBefore(nav,source.nextSibling);
  source._hexAnchorNav=nav;
  var placeholder=document.createElement('div');
  placeholder.className='hex-anchor-nav-placeholder';
  nav.parentNode.insertBefore(placeholder,nav.nextSibling);
  nav.dispatchEvent(new Event('hex:anchor-nav-ready',{bubbles:true}));
  var fixedStart=0;
  var fixedNavHeight=0;
  var originalParent=nav.parentNode;
  var originalNext=nav.nextSibling;

  /* SPの高さ変更時だけ、ナビの再計測をスクロール・UI伸縮の安定後にまとめる。
     ページ全体の高さや通常スクロールの固定判定は保持しない。 */
  var anchorResizeQuietMs=250;
  var anchorResizeTimer=0,anchorResizeWaiting=false,anchorResizeLastMotion=0;
  var anchorViewport=window.visualViewport;
  var anchorResizeWidth=window.innerWidth,anchorResizeHeight=window.innerHeight;
  var anchorResizeVisible=anchorViewport?anchorViewport.height:window.innerHeight;
  function scheduleAnchorResize(){
    window.clearTimeout(anchorResizeTimer);
    anchorResizeTimer=window.setTimeout(finishAnchorResize,anchorResizeQuietMs);
  }
  function observeAnchorViewport(){
    var width=window.innerWidth,height=window.innerHeight;
    var visible=anchorViewport?anchorViewport.height:height;
    var widthChanged=width!==anchorResizeWidth;
    var heightChanged=Math.abs(height-anchorResizeHeight)>.5||
      Math.abs(visible-anchorResizeVisible)>.5;
    anchorResizeWidth=width;anchorResizeHeight=height;anchorResizeVisible=visible;
    if(width>768||widthChanged){
      window.clearTimeout(anchorResizeTimer);anchorResizeTimer=0;
      anchorResizeWaiting=false;
      return false;
    }
    if(heightChanged){
      anchorResizeWaiting=true;anchorResizeLastMotion=Date.now();
      scheduleAnchorResize();
    }
    return anchorResizeWaiting;
  }
  function deferAnchorRemeasure(){
    return observeAnchorViewport();
  }
  function finishAnchorResize(){
    anchorResizeTimer=0;
    observeAnchorViewport();
    if(!anchorResizeWaiting)return;
    if(anchorTouching||welcomeLandingHold||Date.now()-anchorResizeLastMotion<anchorResizeQuietMs){
      scheduleAnchorResize();return;
    }
    requestAnimationFrame(function(){
      observeAnchorViewport();
      if(!anchorResizeWaiting)return;
      if(anchorTouching||welcomeLandingHold||Date.now()-anchorResizeLastMotion<anchorResizeQuietMs){
        scheduleAnchorResize();return;
      }
      window.clearTimeout(anchorResizeTimer);anchorResizeTimer=0;
      anchorResizeWaiting=false;anchorRefreshPending=false;
      syncWelcomeEndAnchor();
      refreshHexAnchorNav();
      refreshAnchorScrollbar();
    });
  }
  function onAnchorViewportResize(){observeAnchorViewport();}
  function onAnchorViewportScroll(){
    observeAnchorViewport();
    if(!anchorResizeWaiting)return;
    anchorResizeLastMotion=Date.now();scheduleAnchorResize();
  }
  window.addEventListener('resize',onAnchorViewportResize,{passive:true});
  window.addEventListener('scroll',onAnchorViewportScroll,{passive:true});
  if(anchorViewport){
    anchorViewport.addEventListener('resize',onAnchorViewportResize,{passive:true});
    anchorViewport.addEventListener('scroll',onAnchorViewportScroll,{passive:true});
  }
  function getHexAnchorHeaderHeight(){
    var propertyName=
      window.innerWidth<=768
        ?'--header_height_smartphone'
        :'--header_height';
    var value=parseFloat(
      getComputedStyle(
        document.documentElement
      ).getPropertyValue(propertyName)
    );

    if(Number.isFinite(value)&&value>0){
      return value;
    }
    if(homePanel){
      var probe=document.createElement('div');
      probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;width:0;';
      probe.style.height='var('+propertyName+',80px)';
      document.body.appendChild(probe);
      var resolved=probe.getBoundingClientRect().height;probe.remove();
      if(resolved>0)return resolved;
    }
    return 80;
  }
  function getHexAnchorFixedHeight(){
    if(!anchorStickyEnabled)return 0;
    var wasFixed=nav.classList.contains('is-fixed');
    var height;

    if(wasFixed){
      height=hexAnchorVisualBottom(nav)-nav.getBoundingClientRect().top;
      fixedNavHeight=height||fixedNavHeight||36;
      return fixedNavHeight;
    }

    if(fixedNavHeight>0){
      return fixedNavHeight;
    }

    /*
     * 初期表示と固定表示ではナビの高さが異なるため、
     * 移動開始前に固定時の実寸を同期計測する。
     */
    nav.classList.add('is-fixed');

    height=hexAnchorVisualBottom(nav)-nav.getBoundingClientRect().top;

    nav.classList.remove('is-fixed');

    fixedNavHeight=height||36;

    return fixedNavHeight;
  }
  function getHexAnchorOffset(){
    var titleSpace=16;

    return(
      getHexAnchorHeaderHeight()+
      getHexAnchorFixedHeight()+
      titleSpace
    );
  }
  function syncHomeAnchorBackground(){
    if(!homePanel)return;
    /* 通常表示は透過背景・紺文字。固定表示の共通CSSには適用しない。 */
    homePanel.style.setProperty('--hex-home-anchor-bg','transparent');
    homePanel.style.setProperty('--hex-home-anchor-ink','#265ab0');
    homePanel.style.setProperty('--hex-home-anchor-hover','#f7d04f');
  }
  function refreshHexAnchorNav(){
    if(deferAnchorRemeasure())return;
    if(welcomeLandingHold)return;
    var nextStickyEnabled=hexAnchorStickyEnabled(source);
    if(nextStickyEnabled!==anchorStickyEnabled){
      clearFixedAnchorAnimation();
      anchorStickyEnabled=nextStickyEnabled;
      nav.dataset.sticky=anchorStickyEnabled?'true':'false';
      fixedNavHeight=0;
      if(homePanel&&window.hexHomeAnchorNav){
        window.hexHomeAnchorNav.stickyEnabled=anchorStickyEnabled;
      }
    }
    syncHomeAnchorBackground();
    if(!anchorStickyEnabled){
      fixedNavHeight=0;fixedStart=Infinity;
      nav.classList.remove('is-fixed');
      placeholder.classList.remove('is-active');placeholder.style.height='0px';
      if(nav.parentNode!==originalParent)originalParent.insertBefore(nav,originalNext);
      updateHexAnchorActive(window.pageYOffset||0);
      return;
    }
    if(anchorTouching){anchorRefreshPending=true;return;}
    anchorShapeCache=new WeakMap();
    if(homePanel&&nav.classList.contains('is-fixed')){
      // 固定中の再計測ではDOM・placeholder・表示演出を戻さない。
      // 元の位置は通常フローに残した高さ保持枠から取得する。
      fixedNavHeight=hexAnchorVisualBottom(nav)-nav.getBoundingClientRect().top||fixedNavHeight||36;
      // 通常ナビの描画下端を、バーを含む固定ナビの実寸下端へ合わせる。
      fixedStart=placeholder.getBoundingClientRect().bottom+
        window.pageYOffset-getHexAnchorFixedHeight()-getHexAnchorHeaderHeight();
      updateHexAnchorNav();
      return;
    }
    var mobileAdjust=0;
    fixedNavHeight=0;
    nav.classList.remove('is-fixed');
    placeholder.classList.remove('is-active');
    placeholder.style.height='0px';
    if(nav.parentNode!==originalParent){
      originalParent.insertBefore(nav,originalNext);
    }
    var normalBottom=hexAnchorVisualBottom(homePanel||nav);
    fixedStart=normalBottom+window.pageYOffset-getHexAnchorFixedHeight()-
      getHexAnchorHeaderHeight()-mobileAdjust;
    updateHexAnchorNav();
  }
  function updateHexAnchorNav(){
    if(welcomeLandingHold)return;
    if(anchorTouching)return;
    if(!anchorStickyEnabled){updateHexAnchorActive(window.pageYOffset||0);return;}
    var scrollTop=
      window.pageYOffset||
      document.documentElement.scrollTop;

    var fixedChanged=false;
    if(scrollTop>=fixedStart){
      if(nav.hexUnfixTween){
        restoreFixedAnchorNav();
      }

      if(!nav.classList.contains('is-fixed')){
        placeholder.style.height=(hexAnchorVisualBottom(nav)-nav.getBoundingClientRect().top)+'px';
        placeholder.classList.add('is-active');
        document.body.appendChild(nav);
        nav.classList.add('is-fixed');
        animateFixedAnchorNav();
        fixedChanged=true;
      }
    }else{
      if(
        nav.classList.contains('is-fixed')&&
        !nav.hexUnfixTween
      ){
        animateAnchorNavUnfix(function(){
          var currentScrollTop=
            window.pageYOffset||
            document.documentElement.scrollTop;

          /* フェード中に再び固定範囲へ戻った場合 */
          if(currentScrollTop>=fixedStart){
            restoreFixedAnchorNav();
            return;
          }

          clearFixedAnchorAnimation();
          nav.classList.remove('is-fixed');
          placeholder.classList.remove('is-active');
          placeholder.style.height='0px';
          originalParent.insertBefore(nav,originalNext);
          nav.dispatchEvent(new Event('hex:anchor-fixed-change'));
          refreshAnchorScrollbar();
        });
      }
    }
    updateHexAnchorActive(scrollTop);
    if(fixedChanged){
      nav.dispatchEvent(new Event('hex:anchor-fixed-change'));
      refreshAnchorScrollbar();
    }
  }
  function updateHexAnchorActive(scrollTop){
    var activePair=null;
    var nextActiveLink=null;
    var previousColor=null;
    var nextColor=null;
    var activeChanged=false;
    var fixed=nav.classList.contains('is-fixed');
    var baseOffset=getHexAnchorOffset()+(anchorStickyEnabled?(fixed?getHexAnchorFixedHeight():getHexAnchorHeaderHeight()):0);
    pairs.forEach(function(pair){
      var landingTop=anchorDocumentTop(pair.target)-baseOffset-anchorShapeClearance(pair.target);
      if(scrollTop+2>=landingTop)activePair=pair;
    });

    nextActiveLink=activePair?activePair.link:null;
    activeChanged=nextActiveLink!==activeAnchorLink;

    if(activeChanged){
      if(activeAnchorLink){
        previousColor=getComputedStyle(
          activeAnchorLink
        ).color;
      }

      if(nextActiveLink){
        nextColor=getComputedStyle(
          nextActiveLink
        ).color;
      }

      pairs.forEach(function(pair){
        pair.link.classList.toggle(
          'is-active',
          pair.link===nextActiveLink
        );
      });

      animateAnchorLinkColor(
        activeAnchorLink,
        previousColor
      );

      animateAnchorLinkColor(
        nextActiveLink,
        nextColor
      );

      activeAnchorLink=nextActiveLink;
    }

    if(activePair&&activeChanged){
      if(
        window.innerWidth<=1000&&
        nav.classList.contains('is-fixed')&&
        anchorList
      ){
        var linkCenter=
          activePair.link.offsetLeft+
          activePair.link.offsetWidth/2;
        var listCenter=
          anchorList.clientWidth/2;
        var maxScroll=
          anchorList.scrollWidth-
          anchorList.clientWidth;
        var targetLeft=
          linkCenter-
          listCenter;
        targetLeft=Math.max(
          0,
          Math.min(targetLeft,maxScroll)
        );
        moveAnchorList(targetLeft);
      }
    }
  }
  /* 別ページからのアンカー移動を補正 */
  function correctHashAnchorPosition(){
    if(hexHistoryNavigation){
      if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
      return;
    }
    if(location.hash==='#top')return;
    if(!hashAnchorTarget){
      if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
      return;
    }
    if(hashAnchorStarted)return;

    hashAnchorStarted=true;
    currentAnchorTarget=hashAnchorTarget;

    var layoutWaitCount=0;

    function waitForDynamicLayout(){
      /* 導入文を省く場合も、タイトル画像・フォントの寸法確定後に移動する。 */
      if(document.querySelector('.hex-page-hero[aria-busy="true"]')){
        window.setTimeout(waitForDynamicLayout,100);
        return;
      }
      var staffArea=document.getElementById('hex-staff-area');
      var targetAfterStaff=
        staffArea&&
        !!(
          staffArea.compareDocumentPosition(
            hashAnchorTarget
          )&Node.DOCUMENT_POSITION_FOLLOWING
        );

      /* スタッフ情報より下へ移動する場合は読込み完了を待つ */
      if(
        targetAfterStaff&&
        staffArea.dataset.hexStaffReady!=='1'&&
        layoutWaitCount<40
      ){
        layoutWaitCount+=1;
        window.setTimeout(waitForDynamicLayout,100);
        return;
      }

      startHashAnchorScroll();
    }

    function startHashAnchorScroll(){
      /* ブラウザ標準のアンカー移動を解除してLenisへ一本化 */
      if(
        window.hexMotion&&
        typeof window.hexMotion.scrollTo==='function'
      ){
        window.hexMotion.scrollTo(0,{
          immediate:true,
          force:true
        });
      }else{
        window.scrollTo({
          top:0,
          left:0,
          behavior:'auto'
        });
      }

      updateHexAnchorNav();

      /* 上端復帰と固定ナビ解除が描画へ反映されてから開始 */
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){
          updateHexAnchorNav();
          scrollToAnchorTarget(hashAnchorTarget);
          if(window.hexPageTransition)window.hexPageTransition.anchorReady=true;
        });
      });
    }

    waitForDynamicLayout();
  }
  /* ゴールドスクロールインジケーター */
  var anchorList=nav.querySelector('.hex-anchor-nav-list');
  var anchorScrollbar=document.createElement('div');
  var anchorScrollbarThumb=document.createElement('span');
  anchorScrollbar.className='hex-anchor-scrollbar';
  anchorScrollbar.setAttribute('aria-hidden','true');
  anchorScrollbarThumb.className='hex-anchor-scrollbar-thumb';
  anchorScrollbar.appendChild(anchorScrollbarThumb);
  nav.appendChild(anchorScrollbar);

  function isHeroAnchorNav(){
    return homePanel&&nav.parentElement===homePanel&&
      homePanel.classList.contains('is-hero-anchor')&&!nav.classList.contains('is-fixed');
  }

  function syncAnchorScrollbar(){
    if(deferAnchorRemeasure())return;
    if(anchorTouching)return;
    if(!anchorList)return;

    var visibleWidth=anchorList.clientWidth;
    var totalWidth=anchorList.scrollWidth;
    var maxScroll=totalWidth-visibleWidth;

    /* ヒーロー内では画面幅にかかわらず、実際のはみ出し量で判定する。 */
    if((!isHeroAnchorNav()&&window.innerWidth>1000)||maxScroll<=1){
      anchorScrollbar.classList.remove('is-visible');
      nav.classList.remove('has-anchor-scrollbar');
      var resetGsap=getAnchorGsap();

      if(resetGsap){
        resetGsap.killTweensOf(anchorScrollbarThumb);
        resetGsap.set(anchorScrollbarThumb,{
          width:'100%',
          x:0
        });
      }else{
        anchorScrollbarThumb.style.width='100%';
        anchorScrollbarThumb.style.transform='translateX(0)';
      }

      return;
    }

    /* 横スクロールが必要 */
    anchorScrollbar.classList.add('is-visible');
    nav.classList.add('has-anchor-scrollbar');
    var barWidth=anchorScrollbar.clientWidth;
    if(!barWidth)return;

    var thumbWidth=Math.max(
      barWidth*(visibleWidth/totalWidth),
      32
    );
    thumbWidth=Math.min(
      thumbWidth,
      barWidth
    );
    var scrollProgress=
      anchorList.scrollLeft/maxScroll;
    var moveWidth=
      (barWidth-thumbWidth)*scrollProgress;
    var gsap=getAnchorGsap();

    if(gsap&&canAnimateAnchorNav()){
      gsap.to(anchorScrollbarThumb,{
        width:thumbWidth,
        x:moveWidth,
        duration:.24,
        ease:'power2.out',
        overwrite:'auto'
      });
    }else{
      anchorScrollbarThumb.style.width=
        thumbWidth+'px';
      anchorScrollbarThumb.style.transform=
        'translateX('+moveWidth+'px)';
    }
  }
  function refreshAnchorScrollbar(){
    if(deferAnchorRemeasure())return;
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        if(deferAnchorRemeasure())return;
        syncAnchorScrollbar();
      });
    });
  }
  document.addEventListener('touchstart',function(){
    anchorTouching=true;nav.dataset.hexAnchorTouching='1';
    var gsap=getAnchorGsap();
    if(gsap)gsap.killTweensOf(anchorList);
  },{passive:true,capture:true});
  function releaseAnchorTouch(event){
    if(event.touches&&event.touches.length)return;
    if(!anchorTouching)return;
    anchorTouching=false;delete nav.dataset.hexAnchorTouching;
    requestAnimationFrame(function(){
      if(anchorTouching)return;
      if(anchorRefreshPending){anchorRefreshPending=false;refreshHexAnchorNav();}
      else updateHexAnchorNav();
      syncAnchorScrollbar();
      nav.dispatchEvent(new Event('hex:anchor-touch-release'));
    });
  }
  document.addEventListener('touchend',releaseAnchorTouch,{passive:true,capture:true});
  document.addEventListener('touchcancel',releaseAnchorTouch,{passive:true,capture:true});
  anchorList.addEventListener(
    'scroll',
    syncAnchorScrollbar,
    {passive:true}
  );

  var anchorMouseDrag=null;
  var suppressAnchorDragClick=false;
  anchorList.addEventListener(
    'pointerdown',
    function(event){
      var gsap=getAnchorGsap();

      if(gsap){
        gsap.killTweensOf(anchorList);
      }
      suppressAnchorDragClick=false;
      if(event.pointerType!=='mouse'||event.button!==0)return;
      if(!isHeroAnchorNav()||anchorList.scrollWidth-anchorList.clientWidth<=1)return;
      anchorMouseDrag={pointerId:event.pointerId,x:event.clientX,left:anchorList.scrollLeft};
    },
    {passive:true}
  );
  anchorList.addEventListener('pointermove',function(event){
    if(!anchorMouseDrag||event.pointerId!==anchorMouseDrag.pointerId)return;
    var distance=event.clientX-anchorMouseDrag.x;
    if(!suppressAnchorDragClick){
      if(Math.abs(distance)<6)return;
      suppressAnchorDragClick=true;
      anchorList.setPointerCapture(event.pointerId);
      anchorList.classList.add('is-anchor-dragging');
    }
    event.preventDefault();
    anchorList.scrollLeft=anchorMouseDrag.left-distance;
  });
  ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(function(type){
    anchorList.addEventListener(type,function(event){
      if(!anchorMouseDrag||event.pointerId!==anchorMouseDrag.pointerId||
        (type==='pointerleave'&&suppressAnchorDragClick))return;
      anchorMouseDrag=null;
      anchorList.classList.remove('is-anchor-dragging');
    });
  });
  anchorList.addEventListener('dragstart',function(event){
    if(anchorMouseDrag)event.preventDefault();
  });
  anchorList.addEventListener('click',function(event){
    if(!suppressAnchorDragClick||!event.detail)return;
    suppressAnchorDragClick=false;
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
  setTimeout(function(){
    refreshHexAnchorNav();
    refreshAnchorScrollbar();
    setTimeout(function(){
      correctHashAnchorPosition();
    },100);
  },100);
  if(document.fonts&&document.fonts.ready){
    document.fonts.ready.then(function(){
      refreshAnchorScrollbar();
    });
  }
  window.addEventListener('scroll',function(){
    updateHexAnchorNav();
  });
  window.addEventListener('hex:viewport-resize',function(){
    refreshHexAnchorNav();
    refreshAnchorScrollbar();
    syncWelcomeEndAnchor();
  });
  var welcomeEndRefreshFrame=0;
  var welcomeLandingHold=null;
  var welcomeLandingTimer=0;
  var welcomeWheelTail=false,welcomeWheelLastBlocked=0;
  function releaseWelcomeLandingHold(preserveWheelTail){
    if(preserveWheelTail!==true)welcomeWheelTail=false;
    clearTimeout(welcomeLandingTimer);welcomeLandingTimer=0;
    var hold=welcomeLandingHold;
    welcomeLandingHold=null;
    document.documentElement.classList.remove('hex-home-anchor-landing-hold');
    if(!hold)return;
    if(window.hexOverlapAnchor&&window.hexOverlapAnchor.clearWheelGesture){
      window.hexOverlapAnchor.clearWheelGesture();
    }
    if(hold.lenis&&hold.resume)hold.lenis.start();
  }
  function holdWelcomeLanding(){
    if(welcomeLandingHold)return;
    welcomeWheelTail=false;
    if(window.hexOverlapAnchor&&window.hexOverlapAnchor.clearWheelGesture){
      window.hexOverlapAnchor.clearWheelGesture();
    }
    if(!welcomeLandingHold){
      var lenis=window.hexMotion&&window.hexMotion.lenis;
      welcomeLandingHold={top:window.pageYOffset,lenis:lenis||null,
        resume:!!(lenis&&!lenis.isStopped)};
      document.documentElement.classList.add('hex-home-anchor-landing-hold');
      if(lenis)lenis.stop();
    }
    clearTimeout(welcomeLandingTimer);
    /* 着地時の慣性を止め、短い待機後に通常スクロールへ戻す。 */
    welcomeLandingTimer=setTimeout(function(){releaseWelcomeLandingHold(true);},500);
  }
  function guardWelcomeLandingInput(event){
    /* 固定中から続く同じホイール操作は、短い無入力区間を挟むまで次操作にしない。 */
    if(event.type==='wheel'){
      var now=Date.now();
      if(!welcomeLandingHold&&welcomeWheelTail){
        if(now-welcomeWheelLastBlocked<140){
          welcomeWheelLastBlocked=now;
          if(event.cancelable)event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        welcomeWheelTail=false;
      }
      if(welcomeLandingHold){welcomeWheelTail=true;welcomeWheelLastBlocked=now;}
    }
    if(!welcomeLandingHold)return;
    if(event.type==='keydown'&&!/^(ArrowDown|ArrowUp|PageDown|PageUp|Home|End| )$/.test(event.key))return;
    if(event.cancelable)event.preventDefault();
    event.stopImmediatePropagation();
  }
  window.addEventListener('wheel',guardWelcomeLandingInput,{passive:false,capture:true});
  window.addEventListener('touchmove',guardWelcomeLandingInput,{passive:false,capture:true});
  window.addEventListener('keydown',guardWelcomeLandingInput,{capture:true});
  nav.addEventListener('click',releaseWelcomeLandingHold,true);
  window.addEventListener('pagehide',releaseWelcomeLandingHold);
  window.addEventListener('hex:viewport-resize',releaseWelcomeLandingHold);
  document.addEventListener('hex:top-returned',releaseWelcomeLandingHold);
  document.addEventListener('hex:home-anchor-bottom-landed',function(){
    if(!homePanel||nav.classList.contains('is-fixed'))return;
    window.hexWelcomeAnchorState=window.hexWelcomeAnchorState||{};
    window.hexWelcomeAnchorState.complete=true;
    syncWelcomeEndAnchor();
    holdWelcomeLanding();
  });
  document.addEventListener('hex:home-anchor-header-landed',function(){
    if(!homePanel||!anchorStickyEnabled)return;
    holdWelcomeLanding();
  });
  function syncWelcomeEndAnchor(){
    if(!homePanel)return;
    if(homePanel.classList.contains('is-hero-anchor')){
      /* ナビはWELCOME本文の下に配置しないため予約高も不要。 */
      window.hexWelcomeAnchorState=window.hexWelcomeAnchorState||{};
      window.hexWelcomeAnchorState.navHeight=0;
      document.documentElement.style.setProperty('--hex-welcome-nav-height','0px');
      return;
    }
    if(window.innerWidth>768&&welcomeLandingHold)return;
    var state=window.hexWelcomeAnchorState||{};
    /* SPは元の配置で先に表示して待機。本文完了時のフェードを待たせない。 */
    var hidden=window.innerWidth>768&&!state.complete;
    homePanel.classList.toggle('is-welcome-end-hidden',hidden);
    nav.classList.toggle('is-welcome-end-hidden',hidden);
    /* 表示準備と寸法の再計算を分け、SPの再計算は停止後のままにする。 */
    if(deferAnchorRemeasure())return;
    if(welcomeLandingHold)return;
    var panelRect=homePanel.getBoundingClientRect();
    var height=hexAnchorVisualBottom(homePanel)-panelRect.top;
    if(height<=0)return;
    /* 固定前の帯（固定後は高さ保持枠）の実寸をWELCOMEの予約領域にする。 */
    window.hexWelcomeAnchorState=state;
    if(Math.abs((state.navHeight||0)-height)>.5){
      state.navHeight=height;
      document.documentElement.style.setProperty('--hex-welcome-nav-height',height+'px');
      document.dispatchEvent(new Event('hex:welcome-nav-resize'));
    }
    if(!Number.isFinite(state.end))return;
    /* ナビを含むWELCOME全体の下端を、自動進行終点の画面下端へ揃える。 */
    var margin=parseFloat(homePanel.style.getPropertyValue('margin-top'))||0;
    var naturalTop=homePanel.getBoundingClientRect().top+window.pageYOffset-margin;
    var scrollbarInset=nav.classList.contains('has-anchor-scrollbar')?1:0;
    var nextMargin=Math.round((state.end-height-naturalTop-scrollbarInset)*10)/10;
    if(Math.abs(nextMargin-margin)<.5)return;
    homePanel.style.setProperty('margin-top',nextMargin+'px','important');
    if(!welcomeEndRefreshFrame){
      welcomeEndRefreshFrame=requestAnimationFrame(function(){
        welcomeEndRefreshFrame=0;
        refreshHexAnchorNav();
      });
    }
  }
  if(homePanel){
    window.hexHomeAnchorNav={panel:homePanel,nav:nav,placeholder:placeholder,
      fixedHeight:getHexAnchorFixedHeight,refresh:refreshHexAnchorNav,syncWelcomeEnd:syncWelcomeEndAnchor,stickyEnabled:anchorStickyEnabled};
    syncHomeAnchorBackground();
    document.addEventListener('hex:hero-layout-updated',syncHomeAnchorBackground);
    syncWelcomeEndAnchor();
    if(window.ResizeObserver){
      var welcomeEndSizeObserver=new ResizeObserver(syncWelcomeEndAnchor);
      welcomeEndSizeObserver.observe(homePanel);
    }
    document.addEventListener('hex:hero-layout-updated',syncWelcomeEndAnchor);
    document.addEventListener('hex:home-overlap-measured',refreshHexAnchorNav);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refreshHexAnchorNav);
    document.dispatchEvent(new CustomEvent('hex:home-anchor-ready',{detail:{panel:homePanel}}));
  }
}

/* =======================================
   日付をYYYY/MM/DD形式に整形
======================================= */
hexReady(function(){
  function formatDateText(root){
    var walker=document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT
    );

    var nodes=[];
    var node;

    while(node=walker.nextNode()){
      nodes.push(node);
    }

    nodes.forEach(function(textNode){
      var parent=textNode.parentNode;
      if(!parent)return;

      if(
        parent.closest(
          'script,style,textarea,input,select,option'
        )
      )return;

      var text=textNode.nodeValue.trim();

      var match=text.match(
        /^(\d{4})\s*(?:年|[\/.\-])\s*(\d{1,2})\s*(?:月|[\/.\-])\s*(\d{1,2})\s*日?$/
      );

      if(!match)return;

      var year=match[1];
      var month=('0'+match[2]).slice(-2);
      var day=('0'+match[3]).slice(-2);

      textNode.nodeValue=
        textNode.nodeValue.replace(
          text,
          year+'/'+month+'/'+day
        );
    });
  }

  formatDateText(document.body);
});

/* =======================================
   記事パーツの末尾自動挿入改行を削除
======================================= */
hexReady(function(){
  var params=new URLSearchParams(location.search);

  /* 本番はp・k、開発環境はshortname・page_type */
  var shortname=params.get('p')||params.get('shortname')||'';
  var pageType=params.get('k')||params.get('page_type')||'';

  var excludedPages=[
    {
      shortname:'work',
      pageType:'work_item'
    },
    {
      shortname:'information',
      pageType:'information_item'
    },
    {
      shortname:'staffblog',
      pageType:'staffblog_item'
    }
  ];

  var isExcluded=excludedPages.some(function(page){
    return (
      shortname===page.shortname &&
      pageType===page.pageType
    );
  });

  /* 施工事例・お知らせ・スタッフブログの記事では削除しない */
  if(isExcluded)return;

  document.querySelectorAll(
    '[id^="PageMain_Txt_"] + br[clear="all"]'
  ).forEach(function(br){
    br.remove();
  });
});

/* =======================================
   テキストリンク サイト内URL自動生成
======================================= */
hexLoad(function(){
  document.querySelectorAll('a[data-shortname][data-pagetype]').forEach(function(link){
    var url=window.hexBuildUrl(link);
    if(!url)return;
    link.href=url;
    link.dataset.hexPageTransition=(link.dataset.type||'internal')==='internal'?'true':'false';
  });
});

/* =======================================
   記事詳細タイトル整形
======================================= */
function hexCleanArticleTitle(text){
  return text.replace(/【(?:スタッフブログ|重要なお知らせ)】[ \u00A0　]*/g,'').replace(/\s+/g,' ').trim();
}

function hexFormatArticleDate(date){
  var dateParts=date&&date.textContent.trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if(!dateParts)return;

  var year=document.createElement('span');
  var monthDay=document.createElement('span');
  year.className='hex-news-date-year';
  year.textContent=dateParts[1];
  monthDay.className='hex-news-date-month-day';
  monthDay.textContent=dateParts[2].padStart(2,'0')+'.'+dateParts[3].padStart(2,'0');
  date.replaceChildren(year,' ',monthDay);
}

hexLoad(function(){
  setTimeout(function(){
    document.querySelectorAll('.gc_auto_frame_post_item_title .date').forEach(hexFormatArticleDate);
    var titles=document.querySelectorAll('.gc_auto_frame_post_item_title h2');
    Array.prototype.forEach.call(titles,function(title){
      if(title.classList.contains('hex-article-title-done'))return;
      title.textContent=hexCleanArticleTitle(title.textContent);
      title.classList.add('hex-article-title-done');
    });
  },0);
});

/* =======================================
   本文リンク 外部リンクアイコン
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var links=document.querySelectorAll('.gc_auto_frame_post_item_body a');
    Array.prototype.forEach.call(links,function(link){
      if(link.classList.contains('hex-link-ready'))return;
      link.classList.add('hex-link-ready');
      var href=link.getAttribute('href')||'';
      if(!href)return;
      if(href.indexOf('http://')!==0&&href.indexOf('https://')!==0)return;
      try{
        var url=new URL(href);
        if(url.hostname===location.hostname)return;
        link.classList.add('hex-link-external');
        link.setAttribute('target','_blank');
        link.setAttribute('rel','noopener');
      }catch(e){}
    });
  },100);
});

/* =======================================
   一覧ページング整形
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var areas=document.querySelectorAll('.bg_page_button');
    Array.prototype.forEach.call(areas,function(area){
      if(area.classList.contains('hex-pager-done'))return;
      area.classList.add('hex-pager-done');
      var buttons=area.getElementsByClassName('page_button');
      Array.prototype.forEach.call(buttons,function(btn){
        var text=btn.textContent.replace(/\s+/g,' ').trim();
        while(btn.firstChild){
          btn.removeChild(btn.firstChild);
        }
        if(text.indexOf('前のページ')!==-1){
          btn.classList.add('hex-pager-prev');
          var leftIcon=document.createElement('i');
          var leftText=document.createElement('span');
          leftIcon.className='fa-solid fa-arrow-left';
          leftText.textContent='前へ';
          btn.appendChild(leftIcon);
          btn.appendChild(leftText);
        }else if(text.indexOf('次のページ')!==-1){
          btn.classList.add('hex-pager-next');
          var rightText=document.createElement('span');
          var rightIcon=document.createElement('i');
          rightText.textContent='次へ';
          rightIcon.className='fa-solid fa-arrow-right';
          btn.appendChild(rightText);
          btn.appendChild(rightIcon);
        }else{
          btn.textContent=text;
        }
      });
    });
  },100);
});

/* =======================================
   記事詳細ページング整形
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var pagers=document.querySelectorAll('.gc_auto_frame_post_item_pager_box');
    Array.prototype.forEach.call(pagers,function(pager){
      if(pager.classList.contains('hex-detail-pager-done'))return;
      var prevBox=pager.querySelector('.gc_auto_frame_post_item_pager_prev_box');
      var nextBox=pager.querySelector('.gc_auto_frame_post_item_pager_next_box');
      var separator=pager.querySelector('.gc_auto_frame_post_item_pager_separator');
      if(prevBox){
        var prevTitle=prevBox.querySelector('.gc_auto_frame_post_item_pager_prev_title');
        if(prevTitle&&prevTitle.textContent.trim()){
          hexBuildDetailPagerSide(prevBox,'prev');
        }else{
          prevBox.classList.add('hex-detail-pager-empty');
          while(prevBox.firstChild){
            prevBox.removeChild(prevBox.firstChild);
          }
        }
      }
      if(nextBox){
        var nextTitle=nextBox.querySelector('.gc_auto_frame_post_item_pager_next_title');
        if(nextTitle&&nextTitle.textContent.trim()){
          hexBuildDetailPagerSide(nextBox,'next');
        }else{
          nextBox.classList.add('hex-detail-pager-empty');
          while(nextBox.firstChild){
            nextBox.removeChild(nextBox.firstChild);
          }
        }
      }
      if(separator)separator.textContent='｜';
      pager.classList.add('hex-detail-pager-done');
    });
  },100);
});
function hexBuildDetailPagerSide(box,type){
  var titleEl=box.querySelector(type==='prev'?'.gc_auto_frame_post_item_pager_prev_title':'.gc_auto_frame_post_item_pager_next_title');
  var title=titleEl?hexCleanDetailPagerTitle(titleEl.textContent):'';
  while(box.firstChild){
    box.removeChild(box.firstChild);
  }
  var icon=document.createElement('i');
  var label=document.createElement('span');
  var titleSpan=document.createElement('span');
  titleSpan.className='hex-detail-pager-title';
  titleSpan.textContent=title;
  label.className='hex-detail-pager-label';
  if(type==='prev'){
    icon.className='fa-solid fa-arrow-left';
    label.appendChild(icon);
    label.appendChild(document.createTextNode('前へ'));
    box.classList.add('hex-detail-pager-prev');
    box.appendChild(label);
    box.appendChild(titleSpan);
  }else{
    icon.className='fa-solid fa-arrow-right';
    label.appendChild(document.createTextNode('次へ'));
    label.appendChild(icon);
    box.classList.add('hex-detail-pager-next');
    box.appendChild(titleSpan);
    box.appendChild(label);
  }
}
function hexCleanDetailPagerTitle(text){
  if(!text)return '';
  return text.replace(/【(?:スタッフブログ|重要なお知らせ)】[ \u00A0　]*/g,'').replace(/\s+/g,' ').trim();
}

/* =======================================
   ヘッダーメニュー採用情報URL・アイコン対応
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var recruitUrl=HEX_IS_PRODUCTION
      ?HEX_URLS.RECRUIT.PRODUCTION
      :HEX_URLS.RECRUIT.DEVELOPMENT;

    document.querySelectorAll('.headermenu_type8 .menu_sub .menu_inner').forEach(function(el){
      if(!el.querySelector('.hex-menu-icon')){
        var iconSpan=document.createElement('span');
        var icon=document.createElement('i');

        iconSpan.className='hex-menu-icon';
        icon.className='fa-solid fa-arrow-right';

        iconSpan.appendChild(icon);
        el.appendChild(iconSpan);
      }

      if(el.textContent.trim()==='採用情報'){
        el.classList.add('menu-external');

        var externalIcon=el.querySelector('.hex-menu-icon i');
        if(externalIcon){
          externalIcon.className='fa-solid fa-arrow-up-right-from-square';
        }

        el.removeAttribute('onclick');
        el.style.cursor='pointer';

        el.addEventListener('click',function(e){
          e.preventDefault();
          e.stopPropagation();
          window.open(recruitUrl,'_blank','noopener');
        },true);
      }
    });
    document.documentElement.dataset.hexHeaderMenuReady='1';
  },0);
});

/* 開幕からWELCOMEの丸が完成するまで、PCヘッダーを簡略表示する。 */
hexReady(function(){
  var hero=document.querySelector('.hex-hero-wrap');
  if(!hero)return;
  var root=document.documentElement;
  var welcome=document.querySelector('.hex-welcome-wrap');
  var desktop=window.matchMedia('(min-width:769px)');
  var heroStates='.hex-opening-pending,.hex-opening-lock,.hex-opening-finishing,'+
    '.hex-hero-display-wait,.hex-hero-return-preparing,.hex-hero-manual-lock';

  function syncHeader(){
    var circleInProgress=!!welcome&&hero.classList.contains('is-welcome-transition')&&
      !welcome.classList.contains('is-v2-circle-complete');
    var active=desktop.matches&&(root.matches(heroStates)||circleInProgress);
    root.classList.toggle('hex-desktop-hero-header',active);
  }

  var observer=new MutationObserver(syncHeader);
  [root,hero,welcome].filter(Boolean).forEach(function(node){
    observer.observe(node,{attributes:true,attributeFilter:['class']});
  });
  if(desktop.addEventListener){desktop.addEventListener('change',syncHeader);}
  else{desktop.addListener(syncHeader);}
  syncHeader();
});

function hexIsDesktopHeroHeaderTarget(target){
  return !!(document.documentElement.classList.contains('hex-desktop-hero-header')&&
    target&&target.closest&&target.closest(
      '.bg_headermenu,.headermenu_type8,.bg_contactbutton,#gc_auto_frame_header_object_smartphone_hum_pupup'
    ));
}

/* =======================================
   スマホメニュー変更
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var popup=document.getElementById(
      'gc_auto_frame_header_object_smartphone_hum_pupup'
    );
    if(!popup)return;
    popup.setAttribute('data-lenis-prevent','');

    var wrapper=popup.closest('.bg_contactbutton');
    var groups=Array.prototype.slice.call(
      popup.querySelectorAll('.menu_right > .menu_group')
    );

    /* ハンバーガーと×アイコンの切り替え */
    if(wrapper){
      var backdrop=document.createElement('div');
      backdrop.className='hex-menu-backdrop';
      backdrop.setAttribute('aria-hidden','true');
      wrapper.appendChild(backdrop);
      backdrop.addEventListener('click',function(event){
        event.stopPropagation();
        if(!wrapper.classList.contains('hex-menu-open')||wrapper.classList.contains('hex-menu-closing'))return;
        var close=popup.querySelector('.closebutton')||wrapper.querySelector(':scope > .menu_button');
        if(close)close.click();
      });
      var animateMenu=window.matchMedia('(prefers-reduced-motion:no-preference)');
      function finishMenuClose(){
        wrapper.classList.remove('hex-menu-closing','hex-menu-close-finished','hex-menu-open');
        wrapper.style.removeProperty('--hex-menu-panel-display');
        popup.inert=false;
      }
      function startMenuClose(){
        if(!animateMenu.matches||!popup.getAnimations)return false;
        wrapper.classList.add('hex-menu-closing');
        var closing=popup.getAnimations().find(function(animation){
          return animation.animationName==='hex-menu-panel-hide'||
            animation.animationName==='hex-menu-panel-hide-up';
        });
        if(!closing){
          wrapper.classList.remove('hex-menu-closing');
          return false;
        }
        popup.inert=true;
        closing.finished.then(function(){
          wrapper.classList.add('hex-menu-close-finished');
          syncSmartphoneMenuState();
        },function(){
          finishMenuClose();
          syncSmartphoneMenuState();
        });
        return true;
      }
      wrapper.addEventListener('click',function(event){
        if(!wrapper.classList.contains('hex-menu-open'))return;
        var target=event.target.closest('.menu_button,.closebutton');
        if(!target||!(target.parentElement===wrapper||popup.contains(target)&&target.matches('.closebutton')))return;
        if(wrapper.classList.contains('hex-menu-closing')){
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        startMenuClose();
      },true);
      function syncSmartphoneMenuState(){
        var display=getComputedStyle(popup).display;
        if(wrapper.classList.contains('hex-menu-closing')){
          if(wrapper.classList.contains('hex-menu-close-finished')&&display==='none')finishMenuClose();
          return;
        }
        if(display!=='none'){
          wrapper.classList.add('hex-menu-open');
          wrapper.style.setProperty('--hex-menu-panel-display',display);
        }else if(wrapper.classList.contains('hex-menu-open')&&!startMenuClose()){
          finishMenuClose();
        }
      }

      var observer=new MutationObserver(function(){
        syncSmartphoneMenuState();
      });

      observer.observe(popup,{
        attributes:true,
        attributeFilter:['style','class']
      });

      syncSmartphoneMenuState();
    }

    /* 親メニューのアコーディオン制御 */
    var submenuDuration=350;
    var submenuEasing='cubic-bezier(.22,1,.36,1)';

    /* 動きを減らす端末設定への対応 */
    if(
      window.matchMedia(
        '(prefers-reduced-motion:reduce)'
      ).matches
    ){
      submenuDuration=0;
    }

    /* 実行中のアニメーションを停止 */
    function cancelSubmenuAnimation(submenu){
      if(!submenu.getAnimations)return;

      submenu.getAnimations().forEach(function(animation){
        animation.cancel();
      });
    }

    /* アニメーション用の一時スタイルを削除 */
    function clearSubmenuAnimationStyles(submenu){
      submenu.style.removeProperty('height');
      submenu.style.removeProperty('opacity');
      submenu.style.removeProperty('overflow');
    }

    /* 子メニューを開く */
    function openSubmenu(submenu){
      cancelSubmenuAnimation(submenu);

      var displayValue=
        window.getComputedStyle(submenu).display;

      if(displayValue==='none'){
        displayValue=
          submenu.dataset.hexOpenDisplay||'block';

        submenu.style.display=displayValue;
      }else{
        submenu.dataset.hexOpenDisplay=displayValue;
      }

      var endHeight=submenu.scrollHeight;

      submenu.style.overflow='hidden';

      var animation=submenu.animate(
        [
          {
            height:'0px',
            opacity:0
          },
          {
            height:endHeight+'px',
            opacity:1
          }
        ],
        {
          duration:submenuDuration,
          easing:submenuEasing
        }
      );

      animation.onfinish=function(){
        clearSubmenuAnimationStyles(submenu);
      };

      animation.oncancel=function(){
        clearSubmenuAnimationStyles(submenu);
      };
    }

    /* 子メニューを閉じる */
    function closeSubmenu(submenu){
      cancelSubmenuAnimation(submenu);

      var displayValue=
        submenu.dataset.hexOpenDisplay||'block';

      /*
       * CMSがdisplay:noneにした後でも、
       * 一度表示状態に戻して閉じる動きを再生
       */
      submenu.style.display=displayValue;
      submenu.style.overflow='hidden';

      var startHeight=submenu.scrollHeight;

      var animation=submenu.animate(
        [
          {
            height:startHeight+'px',
            opacity:1
          },
          {
            height:'0px',
            opacity:0
          }
        ],
        {
          duration:submenuDuration,
          easing:submenuEasing
        }
      );

      animation.onfinish=function(){
        submenu.style.display='none';
        clearSubmenuAnimationStyles(submenu);
      };

      animation.oncancel=function(){
        clearSubmenuAnimationStyles(submenu);
      };
    }

    /* 初期状態を同期 */
    function syncOpenMenu(){
      groups.forEach(function(group){
        var submenu=
          group.querySelector(':scope > .menu_sub');

        if(!submenu)return;

        var displayValue=
          window.getComputedStyle(submenu).display;

        var isOpen=displayValue!=='none';

        if(isOpen){
          submenu.dataset.hexOpenDisplay=displayValue;
        }

        group.classList.toggle(
          'hex-submenu-open',
          isOpen
        );
      });
    }

    /* 親メニューをクリックしたとき */
    groups.forEach(function(group){
      group.addEventListener('click',function(event){

        /* 子メニューのクリックでは開閉しない */
        if(event.target.closest('.menu_inner_group')){
          return;
        }

        /*
         * CMS側のdisplay切り替え完了後に
         * 開閉状態を取得
         */
        window.setTimeout(function(){
          var currentSubmenu=
            group.querySelector(':scope > .menu_sub');

          if(!currentSubmenu)return;

          var wasOpen=
            group.classList.contains(
              'hex-submenu-open'
            );

          var isOpen=
            window.getComputedStyle(
              currentSubmenu
            ).display!=='none';

          /* ほかの親メニューを閉じる */
          groups.forEach(function(otherGroup){
            if(otherGroup===group)return;

            var otherSubmenu=
              otherGroup.querySelector(
                ':scope > .menu_sub'
              );

            if(
              otherSubmenu&&
              otherGroup.classList.contains(
                'hex-submenu-open'
              )
            ){
              closeSubmenu(otherSubmenu);
            }

            otherGroup.classList.remove(
              'hex-submenu-open'
            );
          });

          /* 選択した子メニューを開く */
          if(isOpen&&!wasOpen){
            group.classList.add(
              'hex-submenu-open'
            );

            openSubmenu(currentSubmenu);
          }

          /* 選択した子メニューを閉じる */
          if(!isOpen&&wasOpen){
            group.classList.remove(
              'hex-submenu-open'
            );

            closeSubmenu(currentSubmenu);
          }
        },0);
      });
    });

    syncOpenMenu();

    /* PC・スマホのメニューアイコンと採用情報URL */
    var recruitUrl=HEX_IS_PRODUCTION
      ?HEX_URLS.RECRUIT.PRODUCTION
      :HEX_URLS.RECRUIT.DEVELOPMENT;

    var selector=[
      '.headermenu_type8 .menu_sub .menu_inner',
      '#gc_auto_frame_header_object_smartphone_hum_pupup .menu_inner_group'
    ].join(',');

    document.querySelectorAll(selector).forEach(function(el){
      var isSmartphoneItem=
        el.classList.contains('menu_inner_group');

      var iconSpan=el.querySelector('.hex-menu-icon');
      var icon=iconSpan
        ?iconSpan.querySelector('i')
        :null;

      /* 通常の内部リンクアイコン */
      if(!iconSpan){
        iconSpan=document.createElement('span');
        iconSpan.className='hex-menu-icon';
        iconSpan.setAttribute('aria-hidden','true');

        icon=document.createElement('i');
        icon.className='fa-solid fa-arrow-right';

        iconSpan.appendChild(icon);
        el.appendChild(iconSpan);
      }

      /* スマホの子メニューから親へのイベント伝播を停止 */
      if(
        isSmartphoneItem&&
        el.dataset.hexMenuPropagationReady!=='1'
      ){
        el.dataset.hexMenuPropagationReady='1';

        el.addEventListener('click',function(e){
          e.stopPropagation();
        });
      }

      /* 採用情報を外部リンクに変更 */
      if(el.textContent.trim()!=='採用情報')return;

      el.classList.add('menu-external');

      if(icon){
        icon.className='fa-solid fa-arrow-up-right-from-square';
      }

      el.removeAttribute('onclick');
      el.style.cursor='pointer';

      if(el.dataset.hexRecruitReady==='1')return;
      el.dataset.hexRecruitReady='1';

      el.addEventListener('click',function(e){
        e.preventDefault();
        e.stopPropagation();
        window.open(recruitUrl,'_blank','noopener');
      },true);
    });

    /* ハンバーガーメニュー最下部に電話番号・カレンダーを複製 */
    var headerInfo=document.querySelector(
      '.headermenu_type8 .pc_menu > .hex-header-info'
    );

    var menuPopup=popup.querySelector('.menu_button_popup');

    if(
      headerInfo&&
      menuPopup&&
      !menuPopup.querySelector('.hex-header-info-menu')
    ){
      var headerInfoClone=headerInfo.cloneNode(true);
      headerInfoClone.classList.add('hex-header-info-menu');

      menuPopup.appendChild(headerInfoClone);

      var originalCalendar=
        headerInfo.querySelector('.hex-calendar-open');

      var cloneCalendar=
        headerInfoClone.querySelector('.hex-calendar-open');

      if(originalCalendar&&cloneCalendar){
        cloneCalendar.addEventListener('click',function(event){
          event.preventDefault();
          event.stopPropagation();

          originalCalendar.click();
        });
      }
    }
  },100);
});

/* =======================================
   共通パーツ ボタン・リンク
======================================= */
window.hexIconClass=function(hexType){
  return hexType==='external'?'fa-solid fa-arrow-up-right-from-square':'fa-solid fa-arrow-right';
};
window.hexSetExternal=function(hexAnchor,hexType){
  /* 共通パーツの内部遷移を明示する。data-anchorの有無には依存しない。 */
  hexAnchor.dataset.hexPageTransition=hexType==='internal'?'true':'false';
  if(hexType==='external'){
    hexAnchor.target='_blank';
    hexAnchor.rel='noopener';
  }
};
window.hexGetDesignId=function(){
  var params=new URLSearchParams(location.search);
  var designId=params.get('gc_design_set_ID');
  var apiInput=null;
  var api='';
  var match=null;
  if(designId){
    return designId;
  }
  apiInput=document.getElementById('gc_index_url');
  api=apiInput?apiInput.value:'';
  if(api){
    try{
      designId=new URL(api).searchParams.get('gc_design_set_ID');
      if(designId){
        return designId;
      }
    }catch(e){
      match=api.match(/gc_design_set_ID=(\d+)/);
      if(match){
        if(match[1]){
          return match[1];
        }
      }
    }
  }
  match=document.body.innerHTML.match(/gc_design_set_ID=(\d+)/);
  if(match){
    if(match[1]){
      return match[1];
    }
  }
  return '';
};
window.hexAddAnchor=function(hexUrl,hexAnchor){
  if(!hexUrl){
    return '';
  }
  if(!hexAnchor){
    return hexUrl;
  }
  hexAnchor=String(hexAnchor).replace(/^#/,'');
  if(!hexAnchor){
    return hexUrl;
  }
  return hexUrl+'#'+encodeURIComponent(hexAnchor);
};
window.hexBuildUrl=function(hexView){
  var hexType=hexView.dataset.type||'internal';
  var origin=location.origin;
  var host=location.hostname;
  var shortname='';
  var pagetype='';
  var designId='';
  var anchor=hexView.dataset.anchor||'';
  var url='';
  if(hexType==='external'){
    shortname=hexView.dataset.shortname||'';
    /* 環境別URLが登録されている場合 */
    if(shortname&&HEX_URLS[shortname]){
      url=HEX_IS_PRODUCTION
        ?HEX_URLS[shortname].PRODUCTION
        :HEX_URLS[shortname].DEVELOPMENT;

      return window.hexAddAnchor(url,anchor);
    }

    /* 通常の外部リンク */
    return window.hexAddAnchor(
      hexView.dataset.url||'',
      anchor
    );
  }
  shortname=hexView.dataset.shortname||'';
  pagetype=hexView.dataset.pagetype||'';
  if(!shortname){
    return '';
  }
  if(!pagetype){
    return '';
  }
  if(HEX_IS_PRODUCTION){
    url=origin+'/?p='+encodeURIComponent(shortname)+'&k='+encodeURIComponent(pagetype);
    return window.hexAddAnchor(url,anchor);
  }
  if(host==='02sample28.hopweb.net'){
    designId=window.hexGetDesignId();
    if(!designId){
      return '';
    }
    url=origin+'/addon/gartencloud/ajax_gethtml_site_from_db.php?gc_design_set_ID='+encodeURIComponent(designId)+'&shortname='+encodeURIComponent(shortname)+'&page_type='+encodeURIComponent(pagetype);
    return window.hexAddAnchor(url,anchor);
  }
  return '';
};
window.hexBaseBlock=function(el){
  var current=el;
  while(current){
    if(current.id){
      if(current.id.indexOf('PageLayoutViewList_')===0){
        return current;
      }
    }
    current=current.parentElement;
  }
  return el;
};
window.hexNextBlock=function(el){
  var next=el.nextElementSibling;
  while(next){
    if(next.id){
      if(next.id.indexOf('PageLayoutViewList_')===0){
        return next;
      }
    }
    next=next.nextElementSibling;
  }
  return null;
};
function hexRenderButtonView(hexView){
    if(hexView.dataset.hexButtonReady==='true')return;
    /* WELCOME末尾の共通ボタンは廃止。旧HTMLが残っていても生成しない。 */
    if(hexView.closest('.hex-welcome-wrap')){hexView.hidden=true;return;}
    var hexTitle=hexView.dataset.title||'';
    var hexUrl=window.hexBuildUrl(hexView);
    var hexType=hexView.dataset.type||'internal';
    var hexStyle=hexView.dataset.style||'light';
    var hexWidth=hexView.dataset.width||'100%';
    var hexAlign=hexView.dataset.align||'center';
    var hexWrap=document.createElement('div');
    var hexAnchor=document.createElement('a');
    var hexTitleSpan=document.createElement('span');
    var hexIconSpan=document.createElement('span');
    var hexIcon=document.createElement('i');
    if(!hexTitle)return;
    if(!hexUrl)return;
    hexWrap.className='hex-button-wrap hex-align-'+hexAlign;
    hexWrap.style.width=hexWidth;
    hexAnchor.className='hex-btn-main '+hexStyle;
    hexAnchor.href=hexUrl;
    window.hexSetExternal(hexAnchor,hexType);
    hexTitleSpan.className='hex-btn-main-title';
    hexTitleSpan.innerHTML=hexTitle;
    hexIconSpan.className='hex-btn-main-icon';
    hexIcon.className=window.hexIconClass(hexType);
    hexIconSpan.appendChild(hexIcon);
    hexAnchor.appendChild(hexTitleSpan);
    hexAnchor.appendChild(hexIconSpan);
    hexWrap.appendChild(hexAnchor);
    hexView.parentNode.insertBefore(hexWrap,hexView);
    hexView.style.display='none';
    hexView.dataset.hexButtonReady='true';
}
hexReady(function(){
  document.querySelectorAll('.hex-button-view').forEach(hexRenderButtonView);
  document.querySelectorAll('.hex-link-view').forEach(function(hexView){
    var hexTitle=hexView.dataset.title||'';
    var hexDetail=hexView.dataset.detail||'詳しく見る';
    var hexUrl=window.hexBuildUrl(hexView);
    var hexType=hexView.dataset.type||'internal';
    var hexStyle=hexView.dataset.style||'light';
    var hexWidth=hexView.dataset.width||'100%';
    var hexCol=hexView.dataset.col||'1';
    var hexAlign=hexView.dataset.align||'center';
    var hexWrap=document.createElement('div');
    var hexAnchor=document.createElement('a');
    var hexTitleSpan=document.createElement('span');
    var hexDetailSpan=document.createElement('span');
    var hexIconSpan=document.createElement('span');
    var hexIcon=document.createElement('i');
    if(!hexTitle)return;
    if(!hexUrl)return;
    hexWrap.className='hex-link-wrap hex-align-'+hexAlign;
    hexWrap.style.width=hexWidth;
    hexAnchor.className='hex-link '+hexStyle;
    hexAnchor.href=hexUrl;
    window.hexSetExternal(hexAnchor,hexType);
    hexTitleSpan.className='hex-link-title';
    hexTitleSpan.innerHTML=hexTitle;
    hexIconSpan.className='hex-link-icon';
    hexIcon.className=window.hexIconClass(hexType);
    hexIconSpan.appendChild(hexIcon);
    hexAnchor.appendChild(hexTitleSpan);
    if(hexDetail!=='false'){
      hexDetailSpan.className='hex-link-detail';
      hexDetailSpan.textContent=hexDetail;
      hexAnchor.appendChild(hexDetailSpan);
    }
    hexAnchor.appendChild(hexIconSpan);
    hexWrap.appendChild(hexAnchor);
    hexView.parentNode.insertBefore(hexWrap,hexView);
    hexView.style.display='none';
  });
});

/* =======================================
   共通ボタンの背景色を周囲の実背景色へ同期
======================================= */
(function(){
  'use strict';

  function hasVisibleBackground(color){
    var alphaMatch;

    if(!color||color==='transparent'){
      return false;
    }

    alphaMatch=color.match(
      /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/
    );

    return !alphaMatch||parseFloat(alphaMatch[1])>.01;
  }

  function findButtonSurface(button){
    var isCardButton=button.parentElement.classList.contains('hex-card-button');
    var ownColor=window.getComputedStyle(button).backgroundColor;
    var current;
    var backgroundLayer;
    var color;
    var style;

    /* バナーなど、すでに背景を持つボタンはその色を維持する */
    if(!isCardButton&&hasVisibleBackground(ownColor)){
      return ownColor;
    }

    current=button.parentElement;

    while(current){
      backgroundLayer=current.querySelector(
        ':scope > .background_color,'+
        ':scope > .backgroundcolor_auto'
      );

      if(backgroundLayer){
        color=window.getComputedStyle(
          backgroundLayer
        ).backgroundColor;

        if(hasVisibleBackground(color)){
          return color;
        }
      }

      style=window.getComputedStyle(current);
      color=style.backgroundColor;

      if(hasVisibleBackground(color)){
        return color;
      }
      if(isCardButton&&current.classList.contains('hex-bg-range')){
        return style.getPropertyValue('--hex-bg-range-color').trim()||'#fff';
      }

      current=current.parentElement;
    }

    return '#fff';
  }

  function syncButtonSurfaces(scope){
    var area=scope&&scope.querySelectorAll
      ?scope
      :document;

    area.querySelectorAll(
      '.hex-button-wrap > .hex-btn-main,'+
      '.hex-banner-button > .hex-btn-main,'+
      '.hex-card-button > .hex-btn-main'
    ).forEach(function(button){
      button.style.setProperty(
        '--hex-button-surface',
        findButtonSurface(button)
      );
    });
  }

  window.hexSyncButtonSurfaces=syncButtonSurfaces;

  hexLoad(function(){
    window.setTimeout(function(){
      syncButtonSurfaces(document);
    },0);
  });
})();


/* =======================================
   2026 rebuild: Three.js hero + WELCOME handoff
======================================= */
(function(){
  "use strict";

  var THREE_URL="https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.min.js";
  var HERO_ZOOM_MIN=1;
  /* Intro zoom temporarily disabled; manual zoom remains 100-200%. */
  var HERO_ZOOM_INTRO_START=1;
  var HERO_ZOOM_AUTO=1;
  var HERO_MODEL_SCALE=.9;
  var HERO_MODEL_LIFT=.01;
  var HERO_INITIAL_OFFSET_Y=.1;
  var HERO_ZOOM_MAX=2;
  var HERO_BACKGROUND_FADE_RATIO=400/1854;
  /* SVG画像内の水平上端。画面上の固定位置ではなく画像内の割合。 */
  var HERO_LAYOUT_ANCHOR_Y=250.94686585/941;
  /* 楕円より手前の雲２枚と奥の雲４枚の縦追従率。 */
  var HERO_CLOUD_FRONT_VERTICAL_FOLLOW=.70;
  var HERO_CLOUD_BACK_VERTICAL_FOLLOW=.20;
  var HERO_AUTO_ZOOM_WAIT=300;
  var HERO_AUTO_ZOOM_DURATION=1500;
  /* イージング後の進行率。背景が減速してから見出しを重ねる。 */
  var HERO_CATCH_ZOOM_PROGRESS=.9;
  var HERO_WELCOME_CIRCLE_DURATION_PC=1050;
  var HERO_WELCOME_CIRCLE_DURATION_SP=1300;
  /* WELCOMEへ進む丸の区間だけ。人物選択・見出し・本文の表示時間とは独立。 */
  /* 人物選択と同じ加減速の比率で、PCは2.5倍、SPは同じ所要時間にする。 */
  var WELCOME_MOVE_CIRCLE_DURATION_PC=2625;
  var WELCOME_MOVE_CIRCLE_DURATION_SP=1300;
  var HERO_CHARACTER_CLICK_MAX_MOVE=6;
  var HERO_SP_TAP_MAX_MOVE=12;
  /* WELCOME本文の表示に必要なスクロール量。2なら従来の約2倍。 */
  var WELCOME_BODY_SCROLL_SCALE=2;
  var WELCOME_BODY_AUTO_DURATION=900;
  var threePromise=null;

  function loadThree(){
    if(window.THREE){return Promise.resolve(window.THREE);}
    if(threePromise){return threePromise;}

    threePromise=new Promise(function(resolve,reject){
      var existing=document.querySelector("script[data-hex-three]");
      var script=existing||document.createElement("script");

      function complete(){
        if(window.THREE){resolve(window.THREE);}else{reject(new Error("THREE unavailable"));}
      }

      script.addEventListener("load",complete,{once:true});
      script.addEventListener("error",reject,{once:true});

      if(!existing){
        script.src=THREE_URL;
        script.async=true;
        script.dataset.hexThree="1";
        document.head.appendChild(script);
      }
    });

    return threePromise;
  }

  window.hexPreloadThree=loadThree;

  hexReady(function(){
    var hero=document.querySelector(".hex-hero-wrap");
    var sticky=hero&&hero.querySelector(".hex-hero-sticky");
    var catchElement=hero&&hero.querySelector(".hex-hero-catch");
    var welcomeWrap=document.querySelector(".hex-welcome-wrap")||
      document.getElementById(HOME_SECTIONS.WELCOME);
    var welcomePanel=welcomeWrap&&(
      welcomeWrap.querySelector(".welcome.has-padding")||
      welcomeWrap.querySelector(".welcome")||
      welcomeWrap
    );
    var welcomeCopy=welcomeWrap&&welcomeWrap.querySelector(
      ".hex-opening-copy-source,.hex-welcome-copy"
    );
    var welcomeContents=welcomeWrap&&welcomeWrap.querySelector(".welcome_contents");
    var welcomeFrame=welcomeWrap&&(
      welcomeWrap.closest(".gc_auto_frame_spotitem.gc_auto_frame_background")||
      welcomeWrap.closest("#gc_auto_frame_home_3")||
      welcomeWrap.parentElement
    );
    /* 固定演出用の高さを持つラッパーの後ろに置き、SPだけ末尾の余白を追加する。 */
    if(welcomeWrap){
      var welcomeSpacer=null;
      var welcomeSpacerMedia=window.matchMedia("(max-width:768px)");
      function syncWelcomeSpacer(){
        if(welcomeSpacerMedia.matches){
          if(welcomeSpacer)return;
          welcomeSpacer=document.createElement("div");
          welcomeSpacer.className="hex-overlap-spacer hex-home-overlap-spacer";
          welcomeSpacer.setAttribute("aria-hidden","true");
          welcomeSpacer.textContent="スペーサー";
          welcomeWrap.insertAdjacentElement("afterend",welcomeSpacer);
        }else if(welcomeSpacer){
          welcomeSpacer.remove();
          welcomeSpacer=null;
        }
      }
      syncWelcomeSpacer();
      if(welcomeSpacerMedia.addEventListener){
        welcomeSpacerMedia.addEventListener("change",syncWelcomeSpacer);
      }else{
        welcomeSpacerMedia.addListener(syncWelcomeSpacer);
      }
    }
    var welcomeStage=null;
    var welcomeStageTop=null;
    var welcomeStageScreenTop=null;
    var welcomeStageExitTop=null;
    var welcomeStageFixedHorizontal=null;
    var welcomeDotPending=false;
    var welcomeDotTimer=0;
    var welcomeBodyChars=[];
    var welcomeBodyCompleted=false;
    var welcomeBodyForced=false;
    var welcomeBodyProgress=0;
    var welcomeBodyTarget=0;
    var welcomeBodyStart=0;
    var welcomeBodyStartedAt=0;
    var welcomeBodyFrame=0;
    var welcomeMeasuredHeight=0;
    var welcomeAutoPhase='';
    var welcomeAutoTimer=0;
    var welcomeAutoFrame=0;
    var welcomeReverseActive=false;
    var welcomeReverseFrame=0;
    var welcomeReverseScrollY=null;
    var WELCOME_REVERSE_DURATION=1050;
    var spCircleScrollFrame=0;
    var spCircleReleaseScrollY=null;
    var welcomeButton=null;
    var characterCloseButton=null;
    var activeHero=null;
    var sourceImage=null;
    var heroLayerImages=[];
    var heroHoveredCharacter=null;
    var heroCharacterHoverPops=new Map();
    var HERO_HOVER_POP_DURATION=320;
    // Registration rectangles for losslessly trimmed assets (see images/top-hero/layer-crops.json).
    var HERO_LAYER_CROPS={
      'drawing.webp':{originalWidth:2048,originalHeight:1265,x:186,y:524,width:1696,height:402},
      'exterior01.webp':{originalWidth:2048,originalHeight:1265,x:186,y:463,width:1695,height:163},
      'exterior02.webp':{originalWidth:3000,originalHeight:1854,x:289,y:698,width:1325,height:377},
      'exterior03.webp':{originalWidth:3000,originalHeight:1854,x:1899,y:658,width:804,height:393},
      'exterior04.webp':{originalWidth:3000,originalHeight:1854,x:1019,y:818,width:941,height:398},
      'house.webp':{originalWidth:2048,originalHeight:1265,x:533,y:342,width:979,height:345},
      'pave01.webp':{originalWidth:2048,originalHeight:1265,x:530,y:525,width:1350,height:401},
      'pave02.webp':{originalWidth:3000,originalHeight:1854,x:283,y:832,width:1663,height:382},
      'pave03.webp':{originalWidth:2048,originalHeight:1265,x:799,y:592,width:1074,height:329},
      'plinth.webp':{originalWidth:3000,originalHeight:1854,x:129,y:706,width:2845,height:903},
      'wall01.webp':{originalWidth:2048,originalHeight:1265,x:185,y:503,width:1697,height:153},
      'wall02.webp':{originalWidth:3000,originalHeight:1854,x:1323,y:768,width:684,height:323},
      'wall03.webp':{originalWidth:2048,originalHeight:1265,x:189,y:639,width:727,height:161}
    };
    var heroLayerPopOrder=new Map();
    var heroLayerStyleCache=new WeakMap();
    var heroLayerPopGroupCount=0;
    var HERO_BACKDROP_SELECTOR=":is(.hex-hero-cloud,.hex-hero-clip)";
    var HERO_BACKDROP_SOURCE_SELECTOR=".hex-hero-scene > "+HERO_BACKDROP_SELECTOR+
      ",.hex-hero-scene > .hex-hero-cloud-frame > .hex-hero-cloud";
    var HERO_LAYER_STATIC_SELECTOR=HERO_BACKDROP_SELECTOR+",.hex-hero-plinth-image,.hex-hero-bg img,.hex-hero-character--family,"+
      ".hex-hero-house,.hex-hero-house-layer > img";
    var HERO_LAYER_POP_SELECTORS=[
      ".hex-hero-drawing,.hex-hero-character--supervisor",
      ".hex-hero-wall--01,.hex-hero-wall--03,.hex-hero-character--block",
      ".hex-hero-wall--02,.hex-hero-exterior-image--03,.hex-hero-exterior-image--04,.hex-hero-character--aluminum",
      ".hex-hero-pave--02,.hex-hero-exterior-image--01,.hex-hero-exterior-image,.hex-hero-exterior-layer > img",
      ".hex-hero-pave--01,.hex-hero-pave--03,.hex-hero-character--sakan",
      ".hex-hero-sprite--tree01,.hex-hero-sprite--tree02,.hex-hero-sprite--tree03,.hex-hero-character--pruning",
      ".hex-hero-sprite--underplant01,.hex-hero-sprite--underplant02,.hex-hero-sprite--underplant03"
    ];
    var heroLayerPop={active:false,started:null,elapsed:0,lastFrame:-1};
    var HERO_CHARACTER_FRAME_MS=500;
    var HERO_CHARACTER_FRAME_ORDER=[0,1,2,1];
    var heroCharacterFrames=new Map();
    var heroCharacterFrameTimer=0;
    var heroCharacterFrameStep=0;
    var heroImageIntroReady=false;
    var HERO_LAYER_POP_DURATIONS=[570,530,490,450,410,370,330];
    var heroLayerVersion=0;
    var heroTextureUpdateFrame=0;
    var heroLayerPreviewCache=null;
    var webglStage=null;
    var heroBackdropStage=null;
    var heroClipStage=null;
    var heroClipCards=null;
    var heroClipPegs=null;
    var heroPlinthLabels=null;
    var heroCardModal=null;
    var renderer=null;
    var scene=null;
    var camera=null;
    var heroLayerMeshes=new Map();
    var heroTreeLayers=new Map();
    var HERO_TREE_SWAY=[
      ['.hex-hero-sprite--tree01',1.5,3000],
      ['.hex-hero-sprite--tree02',1.1,3000],
      ['.hex-hero-sprite--tree03',1.8,6000]
    ];
    var textureCanvas=null;
    var renderFrameId=0;
    var heroDevStyleSignature=null;
    var heroDevStyleCheckedAt=0;
    var snapshot=null;
    var snapshotCanvas=null;
    var state={x:0,y:0,vx:0,vy:0,zoom:HERO_ZOOM_INTRO_START};
    var metrics={
      width:1,
      height:1,
      headerHeight:80,
      imageWidth:1,
      imageHeight:1,
      baseScale:1,
      baseLayerScale:1,
      baseVisibleWidth:1,
      baseVisibleHeight:1,
      scale:1,
      maxX:0,
      maxY:0
    };
    var dragging=false;
    var dragStart={
      pointerId:null,
      x:0,
      y:0,
      cameraX:0,
      cameraY:0,
      lastX:0,
      lastY:0,
      lastTime:0
    };
    var activePointers=new Map();
    var pinch={
      active:false,
      startDistance:1,
      startZoom:HERO_ZOOM_MIN,
      anchorX:0,
      anchorY:0,
      rect:null
    };
    var characterAlphaPixels=new WeakMap();
    var heroCharacterBounds=[];
    var heroCharacterHitRect=null,heroCharacterHitScrollX=0,heroCharacterHitScrollY=0;
    var mouseTap={pointerId:null,x:0,y:0,moved:false,character:null};
    var characterFocus={
      active:false,started:0,fromX:0,fromY:0,fromZoom:1,targetX:0,targetY:0,
      maskVisible:false,progress:0,rawProgress:0,returning:false,returnFrom:0,
      circleX:0,circleY:0,circleRadius:0
    };
    var characterFocusMask=null;
    var characterCopyStage=null;
    var characterPhotoAnchor=null;
    var characterCopyChars=[];
    var characterCopyShownAt=0;
    var characterCopyBodyAt=0;
    var characterCopyVisible=false;
    var characterCopyLayoutDirty=true;
    var characterCopySizeObserver=null;
    var characterCopyBodyComplete=false;
    var spTap={pointerId:null,x:0,y:0,hit:false,character:null};
    var interactionLocked=true;
    var heroIntroCameraLocked=false;
    var autoZooming=false;
    var autoZoomPending=false;
    var autoZoomPendingDelay=0;
    var autoZoomTimer=0;
    var autoZoomFrame=0;
    var autoZoomRun=0;
    var welcomeButtonVisible=false;
    var explored=false;
    var welcomeActive=false;
    var welcomeCircleTravel=null;
    var heroAnchorDeparted=false;
    var released=false;
    var ready=false;
    var resizeQueued=false;
    var scrollQueued=false;
    var lastScrollY=window.pageYOffset;
    var handledWheelEvents=typeof WeakSet!=="undefined"
      ?new WeakSet()
      :null;
    var reduced=window.matchMedia&&
      window.matchMedia("(prefers-reduced-motion:reduce)").matches;

    if(!hero||!sticky){return;}

    /* 既存HTMLの雲１層は前後２層に分け、楕円はHTMLの要素だけを使う。 */
    var heroSection=hero.querySelector(".hex-hero");
    var cloudLayers=Array.from(hero.querySelectorAll(
      ".hex-hero > .hex-cloud-layer"
    ));
    var heroEllipse=hero.querySelector(".hex-hero > .hex-hero-ellipse");
    if(heroSection&&cloudLayers.length===1){
      var behindClouds=cloudLayers[0];
      var frontClouds=behindClouds.cloneNode(false);
      behindClouds.classList.add("hex-cloud-layer--behind");
      behindClouds.classList.remove("hex-cloud-layer--front");
      frontClouds.classList.remove("hex-cloud-layer--behind");
      frontClouds.classList.add("hex-cloud-layer--front");
      Array.from(behindClouds.querySelectorAll(".hex-cloud")).forEach(
        function(cloud,index){
          if(cloud.classList.contains("hex-cloud--in-front-of-ellipse")||
            (!cloud.classList.contains("hex-cloud--behind-ellipse")&&
             (cloud.classList.contains("hex-cloud--3")||
              cloud.classList.contains("hex-cloud--6")||
              index===2||index===5))){
            cloud.classList.add("hex-cloud--in-front-of-ellipse");
            frontClouds.appendChild(cloud);
          }else{
            cloud.classList.add("hex-cloud--behind-ellipse");
          }
        }
      );
      heroSection.insertBefore(frontClouds,
        heroEllipse?heroEllipse.nextSibling:behindClouds.nextSibling);
      cloudLayers.push(frontClouds);
    }
    var clouds=cloudLayers.reduce(function(result,layer){
      return result.concat(Array.from(layer.querySelectorAll(".hex-cloud")));
    },[]);
    // bottom01-03 stay out of layout and snapshots while hidden in the CMS.
    var bottomIllustrations=hero.querySelector(".hex-hero-bottom-illustrations--last:not([hidden])");
    var boundaryIllustrations=null;
    var bottomImages=bottomIllustrations
      ?Array.from(bottomIllustrations.querySelectorAll(".hex-hero-bottom-img"))
      :[];
    var bottomArtTravel=new WeakMap();
    var bottomIntroProgress=0;
    var bottomIntroComplete=false;
    bottomImages.forEach(function(image){
      image.addEventListener("load",function(){
        bottomArtTravel.set(image,image.offsetHeight);
        updateBottomIllustrations();
      });
    });

    /* 探索方式では従来の縦スクロール案内を使用しない。 */
    hero.querySelectorAll(".hex-scroll-indicator").forEach(function(indicator){
      indicator.remove();
    });

    function isSp(){return window.matchMedia("(max-width:768px)").matches;}
    function clamp(value,min,max){return Math.min(max,Math.max(min,value));}
    function getWelcomeNavHeight(){
      return Math.max(0,Number(window.hexWelcomeAnchorState&&
        window.hexWelcomeAnchorState.navHeight)||0);
    }
    function getWelcomeContentHeight(){
      return Math.max(1,(metrics.height||window.hexViewportHeight())-
        (isSp()?0:metrics.headerHeight)-getWelcomeNavHeight());
    }
    function getSpCircleRadius(){
      return Math.min(
        clamp(Math.min(window.innerWidth,getWelcomeContentHeight())*.34,128,250),
        Math.max(1,getWelcomeContentHeight()*.5-16)
      );
    }
    function getPcCircleRadius(){
      /* ナビを除いた領域内で、丸の上下と画面左端に16px残す。 */
      return Math.min(
        clamp(Math.min(window.innerWidth,getWelcomeContentHeight())*.42,180,480),
        Math.max(1,window.innerWidth*.27-16),
        Math.max(1,getWelcomeContentHeight()*.5-16)
      );
    }
    function getWelcomeCircleDuration(){
      return isSp()?HERO_WELCOME_CIRCLE_DURATION_SP:HERO_WELCOME_CIRCLE_DURATION_PC;
    }
    function getWelcomeMoveCircleDuration(){
      return isSp()?WELCOME_MOVE_CIRCLE_DURATION_SP:WELCOME_MOVE_CIRCLE_DURATION_PC;
    }
    function welcomeMoveScrollProgress(progress){
      // 人物選択と加減速の比率を共有し、所要時間だけWELCOME側で調整する。
      // 丸の描画はスクロール側の一系統だけで更新する。
      return isSp()?progress:getWelcomeCircleScrollProgress(progress);
    }
    function getWelcomeCircleScrollProgress(progress){
      var lenis=window.hexMotion&&window.hexMotion.lenis;
      var easing=lenis&&lenis.options&&lenis.options.easing;
      // Lenis 1.3.26 supplies this default at scrollTo() time when duration is set.
      // It may therefore be absent from lenis.options even during WELCOME motion.
      return clamp(typeof easing==='function'?easing(progress)
        :Math.min(1,1.001-Math.pow(2,-10*progress)),0,1);
    }
    function getWelcomeCircleProgress(progress){
      var eased=progress*progress*(3-2*progress);
      return isSp()?Math.pow(eased,1.18):eased;
    }
    function stopWelcomeCircleMotion(){
      welcomeCircleTravel=null;
    }
    function welcomeCircleVisualProgress(fallback){
      if(!welcomeCircleTravel)return fallback;
      // Lenis/SPの実際の移動区間を使い、丸だけ別の時計で先行させない。
      var distance=welcomeCircleTravel.to-welcomeCircleTravel.from;
      var progress=distance>1?clamp((window.pageYOffset-welcomeCircleTravel.from)/distance,0,1):1;
      return getWelcomeCircleProgress(progress);
    }
    function renderWelcomeCircle(progress){
      if(!snapshot)return;
      var circle=getWelcomeCircleGeometry(progress);
      if(isSp())circle.y+=getSpWelcomeFixedOffset()*progress;
      var clip='circle('+circle.radius+'px at '+circle.x+'px '+circle.y+'px)';
      snapshot.style.clipPath=clip;snapshot.style.webkitClipPath=clip;
    }
    function startWelcomeCircleMotion(target){
      stopWelcomeCircleMotion();
      if(reduced)return;
      welcomeCircleTravel={from:window.pageYOffset,to:target};
    }
    ['pointerdown','wheel','keydown'].forEach(function(type){
      window.addEventListener(type,stopWelcomeCircleMotion,{passive:true,capture:true});
    });
    window.addEventListener('pagehide',stopWelcomeCircleMotion);
    /* WELCOMEと人物フォーカスで、丸の軌道・サイズ・位置を共有する。 */
    function getWelcomeCircleGeometry(progress){
      var targetRadius=isSp()?getSpCircleRadius():getPcCircleRadius();
      var startRadius=Math.hypot(window.innerWidth,window.hexViewportHeight());
      var startY=metrics.height*.5;
      return {
        radius:startRadius+(targetRadius-startRadius)*progress,
        x:window.innerWidth*.5+(window.innerWidth*(isSp()?.5:.27)-window.innerWidth*.5)*progress,
        y:startY+((isSp()?targetRadius+16:metrics.headerHeight+getWelcomeContentHeight()*.5)-startY)*progress
      };
    }

    function getSpWelcomeFixedOffset(){
      var anchor=window.hexHomeAnchorNav;
      return isSp()&&anchor&&anchor.stickyEnabled?anchor.fixedHeight():0;
    }

    function getSpStageTop(trackCircle){
      var headerTop=activeHero
        ?parseFloat(getComputedStyle(activeHero).marginTop)
        :parseFloat(getComputedStyle(document.documentElement)
          .getPropertyValue('--header_height_smartphone'));
      if(!Number.isFinite(headerTop)){headerTop=80;}
      var panelTop=welcomePanel
        ?(trackCircle&&snapshot?welcomePanel.getBoundingClientRect().top:
          documentTop(welcomePanel)-documentTop(welcomeWrap))
        :0;
      var circleTop=trackCircle&&snapshot
        ?snapshot.getBoundingClientRect().top:headerTop;
      return Math.round(circleTop+getSpWelcomeFixedOffset()+2*getSpCircleRadius()+40-panelTop);
    }
    function documentTop(element){
      return element.getBoundingClientRect().top+window.pageYOffset;
    }

    var spHistoryBody=false,spHistoryRestoring=false;
    function setHeroPageLock(locked){
      if(hexHistoryNavigation&&window.pageYOffset>documentTop(hero)+2)locked=false;
      /* 本文の復帰中・WELCOME以降では、遅れて完了したHero処理で再ロックしない。 */
      if(isSp()&&(welcomeActive||spHistoryBody||spHistoryRestoring))locked=false;
      document.documentElement.classList.toggle(
        "hex-hero-manual-lock",
        !!locked
      );
    }

    function getActiveHero(){
      return hero.querySelector(".hex-hero");
    }

    function revealCatch(withFade){
      if(!catchElement||document.documentElement.classList.contains("hex-opening-lock")||
        document.documentElement.classList.contains("hex-hero-display-wait")||
        document.documentElement.classList.contains("hex-hero-return-preparing")||
        hero.classList.contains("is-catch-waiting")||
        hero.classList.contains("is-intro-departed")||
        hero.classList.contains("is-intro-complete")){return;}
      catchElement.classList.remove("is-exploring");
      if(withFade){
        catchElement.classList.remove("is-catch-visible");
        window.requestAnimationFrame(function(){
          window.requestAnimationFrame(function(){
            catchElement.classList.add("is-catch-visible");
          });
        });
      }else{
        catchElement.classList.add("is-catch-visible");
      }
    }

    function beginExplore(){
      if(explored){return;}
      explored=true;
      hero.classList.add("is-exploring");
      if(catchElement&&!hero.classList.contains("is-intro-playing")){
        catchElement.classList.add("is-exploring");
      }
      updateWelcomeButton();
    }

    function createWelcomeButton(){
      if(welcomeButton){return;}
      welcomeButton=document.createElement("button");
      welcomeButton.className="hex-hero-welcome-button";
      welcomeButton.type="button";
      welcomeButton.setAttribute("aria-label","WELCOMEへ進む");
      welcomeButton.setAttribute("aria-hidden","true");
      welcomeButton.innerHTML=
        '<span>WELCOME</span><i aria-hidden="true"></i>';
      welcomeButton.addEventListener("click",function(event){
        event.preventDefault();
        if(!welcomeButton.classList.contains("is-visible")||welcomeButton.disabled){return;}
        if(characterFocus.maskVisible){
          if(!isSp())startCharacterFocusReturn();
          return;
        }
        beginWelcome(true);
      });
      sticky.appendChild(welcomeButton);

      characterCloseButton=document.createElement("button");
      characterCloseButton.className="hex-character-focus-close";
      characterCloseButton.type="button";
      characterCloseButton.setAttribute("aria-label","人物紹介を閉じる");
      characterCloseButton.innerHTML='<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
      characterCloseButton.addEventListener("click",startCharacterFocusReturn);
      sticky.appendChild(characterCloseButton);
    }

    function updateWelcomeButton(){
      var isBack=characterFocus.maskVisible;
      var visible=!!(
        welcomeButton&&
        ready&&
        (isBack||(hero.classList.contains("is-intro-complete")&&
          !hero.classList.contains("is-intro-departed")))&&
        !welcomeActive&&
        !document.documentElement.classList.contains("hex-opening-lock")
      );

      var anchor=window.hexHomeAnchorNav;
      if(anchor&&anchor.panel.classList.contains('is-hero-anchor')){
        var navWasHidden=anchor.panel.classList.contains('is-welcome-end-hidden');
        var navVisible=ready&&hero.classList.contains('is-subtitle-started')&&
          !hero.classList.contains('is-intro-departed')&&!welcomeActive&&!isBack&&
          !document.documentElement.classList.contains('hex-opening-lock');
        anchor.panel.classList.toggle('is-welcome-end-hidden',!navVisible);
        // The fixed nav lives in body and remains visible after the hero departs.
        var fixedVisible=anchor.nav.classList.contains('is-fixed');
        anchor.nav.classList.toggle('is-welcome-end-hidden',!(fixedVisible||navVisible));
        anchor.panel.setAttribute('aria-hidden',navVisible?'false':'true');
        anchor.nav.inert=!(fixedVisible||navVisible);
        if(navVisible&&navWasHidden&&!fixedVisible&&!hero.classList.contains('is-returned-complete')){
          hexPlayHeroControlPop(anchor.nav);
        }
      }
      /* PCはBACK、SPはスクロール枠の外に置いた閉じるボタンを使う。 */
      if(characterCloseButton){
        var closeVisible=visible&&isBack&&isSp()&&
          characterFocus.rawProgress>=1&&!characterFocus.returning;
        characterCloseButton.classList.toggle("is-visible",closeVisible);
        characterCloseButton.disabled=!closeVisible;
      }
      visible=visible&&isBack&&!isSp();
      if(!welcomeButton){return;}

      /* 人物紹介のBACKボタンだけを従来の位置・サイズで使用する。 */
      welcomeButton.classList.toggle("is-back",isBack);
      var buttonLabel=welcomeButton.querySelector("span");
      var buttonText=isBack?"BACK":"WELCOME";
      if(buttonLabel.textContent!==buttonText){buttonLabel.textContent=buttonText;}
      welcomeButton.setAttribute("aria-label",isBack?"全画面のヒーロー探索へ戻る":"WELCOMEへ進む");
      welcomeButton.disabled=isBack&&characterFocus.returning;
      welcomeButton.tabIndex=visible&&!welcomeButton.disabled?0:-1;
      /* 自動進行終了後からWELCOMEへ進むまで表示。 */
      if(visible===welcomeButtonVisible){return;}
      welcomeButtonVisible=visible;
      welcomeButton.classList.toggle("is-visible",visible);
      welcomeButton.setAttribute("aria-hidden",visible?"false":"true");
    }

    if(HEX_HOME_ANCHOR_ENABLED)document.addEventListener('hex:hero-intro-complete',function(){
      hero.classList.add('is-subtitle-started');
      updateWelcomeButton();
    });
    document.addEventListener('hex:hero-subtitle-start',function(){
      if(hero.classList.contains('is-intro-departed'))return;
      hero.classList.add('is-subtitle-started');
      updateWelcomeButton();
    });
    document.addEventListener('hex:hero-subtitle-complete',function(){
      if(hero.classList.contains('is-intro-departed'))return;
      heroImageIntroReady=true;
      scheduleAutoZoom(0);
    });
    document.addEventListener('hex:hero-subtitle-reset',function(){
      heroImageIntroReady=false;
      hero.classList.remove('is-subtitle-started');
      updateWelcomeButton();
    });

    function syncHeroCatchAnchorHeight(){
      var anchor=window.hexHomeAnchorNav;
      if(!catchElement||!anchor||!anchor.panel.classList.contains('is-hero-anchor'))return;
      /* 再生中は着地位置に合わせた見出しの高さを保つ。 */
      if(hero.classList.contains('is-intro-playing')&&
        catchElement.classList.contains('is-catch-visible'))return;
      /* 登場時の移動量を除き、下端に着地したときのナビの高さで揃える。 */
      catchElement.style.setProperty('--hex-hero-anchor-height',anchor.panel.offsetHeight+'px');
    }

    var heroAnchorSizeObserver=HEX_HOME_ANCHOR_ENABLED&&window.ResizeObserver
      ?new ResizeObserver(syncHeroCatchAnchorHeight):null;
    function bindHeroAnchor(){
      var anchor=window.hexHomeAnchorNav;
      if(!anchor)return;
      anchor.nav.addEventListener('hex:anchor-fixed-change',updateWelcomeButton);
      if(heroAnchorSizeObserver)heroAnchorSizeObserver.observe(anchor.panel);
      syncHeroCatchAnchorHeight();
      updateWelcomeButton();
    }
    if(HEX_HOME_ANCHOR_ENABLED)document.addEventListener('hex:home-anchor-ready',bindHeroAnchor);
    if(HEX_HOME_ANCHOR_ENABLED&&!heroAnchorSizeObserver){
      window.addEventListener('hex:viewport-resize',syncHeroCatchAnchorHeight,{passive:true});
    }
    if(HEX_HOME_ANCHOR_ENABLED)bindHeroAnchor();

    function updateZoomMetrics(){
      var zoom=clamp(state.zoom,reduced?HERO_ZOOM_MIN:HERO_ZOOM_INTRO_START,HERO_ZOOM_MAX);
      var visibleWidth;
      var visibleHeight;

      state.zoom=zoom;
      metrics.scale=metrics.baseScale*zoom;
      visibleWidth=metrics.baseVisibleWidth/zoom;
      visibleHeight=metrics.baseVisibleHeight/zoom;
      metrics.maxX=Math.max((metrics.imageWidth-visibleWidth)/2,0);
      metrics.maxY=Math.max((metrics.imageHeight-visibleHeight)/2,0);

      if(camera){
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
    }

    function applyZoomAt(nextZoom,clientX,clientY,rect){
      var oldScale=Math.max(metrics.scale,.001);
      var focusRect=rect||webglStage.getBoundingClientRect();
      var dx=clientX-(focusRect.left+focusRect.width/2);
      var dy=clientY-(focusRect.top+focusRect.height/2);
      var anchorX=state.x+dx/oldScale;
      var anchorY=state.y-dy/oldScale;
      var clampedZoom=clamp(nextZoom,HERO_ZOOM_MIN,HERO_ZOOM_MAX);

      if(Math.abs(clampedZoom-state.zoom)<.0001){return false;}
      state.zoom=clampedZoom;
      updateZoomMetrics();
      state.x=anchorX-dx/Math.max(metrics.scale,.001);
      state.y=anchorY+dy/Math.max(metrics.scale,.001);
      state.vx=0;
      state.vy=0;
      setCamera();
      return true;
    }

    function cancelAutoZoom(unlock){
      heroIntroCameraLocked=false;
      finishHeroLayerPop();
      cancelCharacterFocus();
      autoZoomRun+=1;
      window.clearTimeout(autoZoomTimer);
      window.cancelAnimationFrame(autoZoomFrame);
      autoZoomTimer=0;
      autoZoomFrame=0;
      autoZooming=false;
      hero.classList.remove("is-auto-zooming");
      if(unlock){interactionLocked=false;}
    }

    function startAutoZoom(){
      var run;
      var started=0;

      if(!heroImageIntroReady){autoZoomPending=true;return;}

      if(isSp()&&(welcomeActive||spHistoryBody||spHistoryRestoring)){
        autoZoomPending=false;cancelAutoZoom(true);return;
      }
      if(document.documentElement.classList.contains('hex-opening-lock')){
        autoZoomPending=true;
        return;
      }
      autoZoomPending=false;
      cancelAutoZoom(false);
      bottomIntroProgress=0;
      state.x=0;
      state.y=0;
      state.vx=0;
      state.vy=0;
      state.zoom=HERO_ZOOM_INTRO_START;
      spTap.pointerId=null;
      updateZoomMetrics();
      /* 最初の画像表示は高さ中央ではなく画像の上端に揃える。 */
      state.y=0;
      setCamera();

      if(!reduced&&activeHero&&activeHero.classList.contains("is-v2-fallback")){
        heroLayerPop.active=true;
        heroLayerPop.started=performance.now();
        heroLayerPop.elapsed=0;
        updateHeroLayerTransforms();
        function advanceFallbackPop(now){
          advanceHeroLayerPop(now);
          autoZoomFrame=heroLayerPop.active?window.requestAnimationFrame(advanceFallbackPop):0;
        }
        autoZoomFrame=window.requestAnimationFrame(advanceFallbackPop);
        interactionLocked=false;
        return;
      }

      if(reduced||!renderer||!camera){
        bottomIntroProgress=1;
        updateBottomIllustrations();
        interactionLocked=false;
        return;
      }

      interactionLocked=true;
      autoZooming=true;
      heroIntroCameraLocked=true;
      heroLayerPop.active=true;
      heroLayerStyleCache=new WeakMap();
      heroLayerPop.started=null;
      heroLayerPop.elapsed=0;
      heroLayerPop.lastFrame=-1;
      updateTextureSource(sourceImage);
      renderer.render(scene,camera);
      webglStage.classList.remove('is-layer-pop-pending');
      hero.classList.add("is-auto-zooming");
      run=autoZoomRun;

      autoZoomTimer=window.setTimeout(function(){
        autoZoomTimer=0;
        function frame(now){
          var progress;
          var eased;
          if(run!==autoZoomRun||welcomeActive){return;}
          if(!started){
            started=now;
            heroLayerPop.started=now;
          }
          progress=clamp((now-started)/HERO_AUTO_ZOOM_DURATION,0,1);
          eased=progress<.5
            ?4*progress*progress*progress
            :1-Math.pow(-2*progress+2,3)/2;
          bottomIntroProgress=eased;
          state.zoom=HERO_ZOOM_INTRO_START+
            (HERO_ZOOM_AUTO-HERO_ZOOM_INTRO_START)*eased;
          if(HERO_ZOOM_INTRO_START!==HERO_ZOOM_AUTO){updateZoomMetrics();}
          /* 上端合わせから画像中央へ、ズーム完了と同時に移動を終える。 */
          state.y=0;
          if(HERO_ZOOM_INTRO_START!==HERO_ZOOM_AUTO){
            setCamera();
          }else{
            updateBottomIllustrations();
            updateWelcomeButton();
          }

          if(progress<1){
            autoZoomFrame=window.requestAnimationFrame(frame);
          }else{
            autoZoomFrame=0;
            autoZooming=false;
            interactionLocked=heroIntroCameraLocked;
            hero.classList.remove("is-auto-zooming");
            updateWelcomeButton();
          }
        }
        autoZoomFrame=window.requestAnimationFrame(frame);
      },0);
    }

    function scheduleAutoZoom(delay){
      if(isSp()&&(welcomeActive||spHistoryBody||spHistoryRestoring)){
        autoZoomPending=false;cancelAutoZoom(true);return;
      }
      autoZoomPending=true;
      autoZoomPendingDelay=Math.max(0,delay||0);
      interactionLocked=true;
      window.clearTimeout(autoZoomTimer);
      if(!heroImageIntroReady||!ready||((!renderer||!camera)&&
        !hero.classList.contains("is-v2-fallback"))||
        document.documentElement.classList.contains("hex-opening-lock")||
        document.documentElement.classList.contains("hex-hero-display-wait")||
        document.documentElement.classList.contains("hex-hero-return-preparing")){return;}
      autoZoomPending=false;
      autoZoomTimer=window.setTimeout(startAutoZoom,autoZoomPendingDelay);
    }

    function createWelcomeStage(){
      if(!welcomePanel||welcomeStage){return;}

      welcomeStage=document.createElement("div");
      welcomeStage.className="hex-v2-welcome-copy-stage";

      if(welcomeCopy){
        welcomeCopy.classList.add(
          "hex-handoff-copy",
          "hex-welcome-copy",
          "hex-welcome-final-copy",
          "is-copy-active"
        );
        welcomeStage.appendChild(welcomeCopy);
      }

      if(welcomeContents&&welcomeContents!==welcomeCopy){
        welcomeStage.appendChild(welcomeContents);
      }

      welcomePanel.appendChild(welcomeStage);
      prepareWelcomeBody();
      welcomeWrap.classList.add(
        "hex-v2-welcome",
        "is-welcome-active",
        "is-welcome-copy-ready"
      );
      positionWelcomeStageInPanel();
    }

    function measureWelcomeStageFixedHorizontal(){
      var wasFixed=welcomeStage.classList.contains("is-screen-fixed");
      var oldLeft=welcomeStage.style.left;
      var oldRight=welcomeStage.style.right;
      var oldWidth=welcomeStage.style.width;
      if(!wasFixed){welcomeStage.classList.add("is-screen-fixed");}
      welcomeStage.style.removeProperty("left");
      welcomeStage.style.removeProperty("right");
      welcomeStage.style.removeProperty("width");
      var rect=welcomeStage.getBoundingClientRect();
      if(!wasFixed){welcomeStage.classList.remove("is-screen-fixed");}
      if(oldLeft){welcomeStage.style.left=oldLeft;}
      if(oldRight){welcomeStage.style.right=oldRight;}
      if(oldWidth){welcomeStage.style.width=oldWidth;}
      return{left:rect.left,width:rect.width};
    }

    function positionWelcomeStageOnScreen(){
      if(!welcomeStage){return;}
      /* 固定中も通常配置で測定した横位置・幅を使い、停止時の再計算を避ける。 */
      var horizontal=welcomeStageFixedHorizontal||
        measureWelcomeStageFixedHorizontal();
      welcomeStageFixedHorizontal=horizontal;
      welcomeStage.style.left=horizontal.left+"px";
      welcomeStage.style.right="auto";
      welcomeStage.style.width=horizontal.width+"px";
    }

    function positionWelcomeStageInPanel(rect){
      if(!welcomeStage||!welcomePanel){return;}
      var horizontal=rect
        ?{left:rect.left,width:rect.width}
        :(welcomeStageFixedHorizontal||measureWelcomeStageFixedHorizontal());
      welcomeStageFixedHorizontal=horizontal;
      var width=horizontal.width;
      var left=horizontal.left;
      var relativeLeft=(left-welcomePanel.getBoundingClientRect().left)+"px";
      if(welcomeStage.style.left!==relativeLeft){
        welcomeStage.style.left=relativeLeft;
      }
      if(welcomeStage.style.right!=="auto"){
        welcomeStage.style.right="auto";
      }
      if(welcomeStage.style.width!==width+"px"){
        welcomeStage.style.width=width+"px";
      }
    }

    function prepareWelcomeBody(){
      var body=welcomeContents&&welcomeContents.querySelector(".text");
      if(!body||welcomeBodyChars.length){return;}
      welcomeBodyChars=prepareCopyBody(body);
    }

    /* WELCOMEと人物紹介で、改行を維持した同じ文字表示を使う。 */
    function prepareCopyBody(body){
      var characters=[];
      var walker;
      var nodes=[];
      var node;
      var segments;
      var fragment;
      var span;
      if(!body){return characters;}
      walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
      while((node=walker.nextNode())){nodes.push(node);}
      nodes.forEach(function(textNode){
        var value=textNode.nodeValue;
        if(!value||!value.trim()){return;}
        segments=(window.Intl&&Intl.Segmenter)
          ?Array.from(new Intl.Segmenter("ja",{granularity:"grapheme"}).segment(value),function(part){return part.segment;})
          :Array.from(value);
        fragment=document.createDocumentFragment();
        segments.forEach(function(character){
          if(/^\s+$/.test(character)){
            fragment.appendChild(document.createTextNode(character));
            return;
          }
          span=document.createElement("span");
          span.className="hex-v2-body-char";
          span.textContent=character;
          fragment.appendChild(span);
          characters.push(span);
        });
        textNode.parentNode.replaceChild(fragment,textNode);
      });
      return characters;
    }

    function onWelcomeScroll(){
      if(hexHistoryNavigation&&window.pageYOffset>documentTop(hero)+2)setHeroPageLock(false);
      if(welcomeReverseActive&&welcomeReverseScrollY!==null&&
        Math.abs(window.pageYOffset-welcomeReverseScrollY)>.5){
        window.scrollTo({top:welcomeReverseScrollY,left:0,behavior:'instant'});
      }
      queueScrollEffects();
    }

    function renderWelcomeBody(progress){
      window.hexWelcomeAnchorState=window.hexWelcomeAnchorState||{};
      window.hexWelcomeAnchorState.complete=reduced||progress>=.999;
      if(window.hexHomeAnchorNav&&window.hexHomeAnchorNav.syncWelcomeEnd){
        window.hexHomeAnchorNav.syncWelcomeEnd();
      }
      renderCopyBody(welcomeBodyChars,progress);
    }

    function renderCopyBody(characters,progress){
      var totalDuration=.8+Math.max(0,characters.length-1)*.02;
      var time=progress*totalDuration;
      characters.forEach(function(character,index){
        var local=reduced?1
          :clamp((time-index*.02)/.8,0,1);
        /* 本文の移動は親要素の自然なスクロールだけに任せる。 */
        character.style.opacity=Math.min(1,local*8);
      });
    }

    function advanceWelcomeBody(now){
      var fraction=clamp((now-welcomeBodyStartedAt)/1000,0,1);
      welcomeBodyProgress=
        welcomeBodyStart+(welcomeBodyTarget-welcomeBodyStart)*fraction;
      renderWelcomeBody(welcomeBodyProgress);
      if(fraction<1){
        welcomeBodyFrame=window.requestAnimationFrame(advanceWelcomeBody);
      }else{
        welcomeBodyFrame=0;
        if(welcomeBodyProgress>=.999){
          welcomeBodyCompleted=true;
          queueScrollEffects();
        }else{
          welcomeBodyCompleted=false;
        }
      }
    }

    function updateWelcomeBody(circleDone,scrollProgress){
      /* 配置は固定し、本文の表示だけをWELCOME内のスクロール量で進める。 */
      var target=isSp()
        ?(reduced||welcomeBodyForced||circleDone?1:0)
        :(welcomeBodyForced?1:(circleDone?scrollProgress:0));
      if(!welcomeBodyChars.length){return;}
      /* 進行方向に関係なく現在のスクロール位置へ即座に同期する。 */
      window.cancelAnimationFrame(welcomeBodyFrame);
      welcomeBodyFrame=0;
      welcomeBodyTarget=target;
      welcomeBodyProgress=target;
      welcomeBodyCompleted=target>=.999;
      renderWelcomeBody(target);
    }

    function measureWelcome(){
      var viewport=Math.max(window.hexViewportHeight(),1);
      var navHeight=getWelcomeNavHeight();
      var contentHeight=getWelcomeContentHeight();
      var stageHeight=welcomeStage
        ?Math.max(welcomeStage.scrollHeight,welcomeStage.offsetHeight,1)
        :viewport*.7;
      var stageStart=welcomeStageTop===null&&isSp()
        ?getSpStageTop(false):welcomeStageTop;
      var bodyTravel=stageStart===null
        ?viewport+stageHeight
        :Math.max(stageStart+stageHeight-contentHeight*.5,contentHeight*.5);
      var travel;
      var totalHeight;
      if(isSp()){
        /* SPは本文の下端をWELCOMEの終端に揃える。後続の既存スペーサーはそのまま残す。 */
        var panelOffset=welcomePanel&&welcomeWrap
          ?documentTop(welcomePanel)-documentTop(welcomeWrap):0;
        var stageBottom=panelOffset+(stageStart===null?viewport:stageStart)+
          stageHeight;
        travel=Math.max(1,Math.ceil(stageBottom+navHeight-viewport));
        totalHeight=Math.ceil(viewport+travel);
        /* SPは通常のスワイプ量で本文を完了させ、追加操作で引き止めない。 */
        bodyTravel=travel;
      }else{
        /* PCでは本文が進む距離だけを延ばし、固定の解除順は維持する。 */
        bodyTravel*=WELCOME_BODY_SCROLL_SCALE;
        travel=bodyTravel+Math.max(220,Math.round(viewport*.45));
        totalHeight=Math.ceil(viewport+travel);
      }
      if(totalHeight!==welcomeMeasuredHeight){
        welcomeMeasuredHeight=totalHeight;
        if(welcomeWrap){
          welcomeWrap.style.setProperty("--hex-v2-welcome-travel",travel+"px");
          welcomeWrap.style.minHeight=totalHeight+"px";
        }
        if(welcomeFrame){
          welcomeFrame.style.setProperty(
            "--hex-v2-welcome-total-height",totalHeight+"px"
          );
        }
        document.dispatchEvent(new Event("hex:hero-layout-updated"));
      }
      window.hexWelcomeAnchorState=window.hexWelcomeAnchorState||{};
      window.hexWelcomeAnchorState.end=welcomeWrap
        ?documentTop(welcomeWrap)+totalHeight:null;
      if(window.hexHomeAnchorNav&&window.hexHomeAnchorNav.syncWelcomeEnd){
        window.hexHomeAnchorNav.syncWelcomeEnd();
      }
      return{viewport:viewport,contentHeight:contentHeight,navHeight:navHeight,stageHeight:stageHeight,
        bodyTravel:bodyTravel,travel:travel};
    }

    function updateBottomIllustrations(){
      // Preserve intro readiness only; bottom and old anchor rise animations are disabled.
      if(reduced||bottomIntroProgress>=1){bottomIntroComplete=true;}
    }

    function setHeroBackgroundGradient(element,centerY,layerHeight){
      // Match the old ellipse.svg fade length, ending at the projected model center.
      element.style.setProperty('--hex-hero-gradient-center',centerY+'px');
      element.style.setProperty('--hex-hero-gradient-fade',layerHeight*HERO_BACKGROUND_FADE_RATIO+'px');
    }

    function setCamera(){
      var nextX;
      var nextY;
      if(!camera||heroIntroCameraLocked){return;}
      heroRenderDirty=true;
      /* 丸表示中は人物を左側の丸の中央へ置くため、通常の探索範囲で制限しない。 */
      nextX=characterFocus.maskVisible?state.x:clamp(state.x,-metrics.maxX,metrics.maxX);
      nextY=characterFocus.maskVisible?state.y:clamp(state.y,-metrics.maxY,metrics.maxY);
      if(nextX!==state.x){state.vx=0;}
      if(nextY!==state.y){state.vy=0;}
      state.x=nextX;
      state.y=nextY;
      camera.position.x=state.x;
      camera.position.y=state.y+metrics.baseVisibleHeight*HERO_INITIAL_OFFSET_Y;
      camera.updateMatrixWorld();
      setHeroBackgroundGradient(activeHero,metrics.height/2+(camera.position.y-metrics.baseVisibleHeight*HERO_MODEL_LIFT)*metrics.scale,
        metrics.imageHeight*metrics.scale*metrics.baseLayerScale);
      if(heroBackdropStage||heroClipStage||heroPlinthLabels?.length){
        var backdropOrigin=getHeroBackdropOrigin();
        var backdropTransform="translate3d("+backdropOrigin.x+"px,"+
          backdropOrigin.y+"px,0) scale("+metrics.scale+")";
        if(heroBackdropStage)heroBackdropStage.style.transform=backdropTransform;
        if(heroClipStage)heroClipStage.style.transform=backdropTransform;
        if(heroPlinthLabels?.length){
          var plinthRect=getHeroLayerRect(sourceImage,metrics.imageWidth,metrics.imageHeight,metrics.baseLayerScale);
          layoutHeroPlinthLabels(plinthRect,backdropOrigin.x,backdropOrigin.y,metrics.scale,state.zoom);
        }
      }
      /* 最初の雲の位置を保ち、縦だけ手前・奥ごとに追従率を変える。 */
      clouds.forEach(function(cloud){
        var isFront=cloud.classList.contains("hex-cloud--in-front-of-ellipse");
        var depth=isFront?.32:.12;
        var verticalFollow=isFront
          ?HERO_CLOUD_FRONT_VERTICAL_FOLLOW:HERO_CLOUD_BACK_VERTICAL_FOLLOW;
        var cloudX=-Math.round(state.x*metrics.scale*depth*10)/10+"px";
        var cloudY=Math.round((metrics.maxY*depth+
          (state.y-metrics.maxY)*verticalFollow)*metrics.scale*10)/10+"px";
        if(cloud.style.getPropertyValue("--hex-cloud-parallax-x")!==cloudX){
          cloud.style.setProperty("--hex-cloud-parallax-x",cloudX);
        }
        if(cloud.style.getPropertyValue("--hex-cloud-parallax-y")!==cloudY){
          cloud.style.setProperty("--hex-cloud-parallax-y",cloudY);
        }
      });
      if(heroEllipse){
        /* SVGも図面・建物・外構と同じ倍率で、元画像の中央に配置する。 */
        var ellipseSourceWidth=metrics.imageWidth*metrics.scale;
        var sourceHeight=metrics.imageHeight*metrics.scale;
        var layerScale=metrics.baseLayerScale;
        /* 初回90%からのズーム中も、パン位置を含めて画面左右を覆う。 */
        var ellipseWidth=Math.max(ellipseSourceWidth*layerScale,
          metrics.width+2*Math.abs(state.x*metrics.scale)+4);
        var ellipseHeight=sourceHeight*layerScale;
        var ellipseX=(metrics.width-ellipseWidth)/2-state.x*metrics.scale;
        var sourceY=(metrics.height-sourceHeight)/2+
          camera.position.y*metrics.scale;
        /* SVGの水平上端を模型グループの中央へ置く。模型側の位置は変えない。 */
        var ellipseY=sourceY+sourceHeight/2-ellipseHeight*HERO_LAYOUT_ANCHOR_Y;
        /* 植栽の下端もSVGの水平上端へ揃える。 */
        var flatTop=ellipseY+ellipseHeight*HERO_LAYOUT_ANCHOR_Y;
        if(boundaryIllustrations){
          boundaryIllustrations.style.setProperty('--hex-boundary-top',flatTop+'px');
        }
        if(bottomIllustrations){
          bottomIllustrations.style.setProperty('--hex-bottom-baseline',(metrics.height-flatTop)+'px');
        }
        heroEllipse.style.width=ellipseWidth+"px";
        heroEllipse.style.height=ellipseHeight+"px";
        heroEllipse.style.transform="translate3d("+ellipseX+"px,"+ellipseY+"px,0)";
        /* 開幕プレビューの建物には、楕円の補完幅を適用しない。 */
        heroEllipse.style.setProperty("--hex-ellipse-source-width",ellipseSourceWidth+"px");
        heroEllipse.style.setProperty("--hex-ellipse-source-height",sourceHeight+"px");
        heroEllipse.style.setProperty("--hex-ellipse-source-transform","translate3d("+
          ((metrics.width-ellipseSourceWidth)/2-state.x*metrics.scale)+"px,"+sourceY+"px,0)");
      }
      if(bottomIllustrations){
        /* 表示高だけからサイズを決め、画面幅・手動ズームには連動させない。 */
        var baseWidth=metrics.imageWidth*(metrics.height/metrics.imageHeight)*1.1;
        var panX=state.x*metrics.baseScale*HERO_ZOOM_MIN;
        var baseX=(metrics.width-baseWidth)/2-panX;
        if(bottomIllustrations.style.width!==baseWidth+"px"){
          bottomIllustrations.style.width=baseWidth+"px";
          bottomImages.forEach(function(image){
            bottomArtTravel.set(image,image.offsetHeight);
          });
        }
        bottomIllustrations.style.transform="translate3d("+baseX+"px,0,0)";
        /* 100%表示時を基準に、01と03は75%、02は50%追従する。 */
        bottomIllustrations.style.setProperty("--hex-bottom-moss-parallax-x",-panX*.25+"px");
        var mossEdgeInset=metrics.maxX*metrics.baseScale*HERO_ZOOM_MIN*.75;
        bottomIllustrations.style.setProperty("--hex-bottom-moss-edge-inset",
          mossEdgeInset+"px");
        if(boundaryIllustrations){
          /* 01の画面上の外端位置と75%の横追従を、そのまま04へ共有する。 */
          boundaryIllustrations.style.setProperty('--hex-boundary-width',
            (baseWidth*.56)+'px');
          boundaryIllustrations.style.setProperty('--hex-boundary-left',
            (-mossEdgeInset-panX*.75)+'px');
          boundaryIllustrations.style.setProperty('--hex-boundary-right',
            (-mossEdgeInset+panX*.75)+'px');
        }
        /* 03の透過余白を除く外側端は、10度回転後に幅の約20.94%内側。
           この余白を補正し、ドラッグ限界で絵の端をさらに10px外へ出す。 */
        bottomIllustrations.style.setProperty("--hex-bottom-tree-edge-inset",
          (mossEdgeInset+baseWidth*.31*.20940020624058428+10)+"px");
        /* 左右のドラッグ限界で、対応する02の外側端が画面端に揃う。 */
        bottomIllustrations.style.setProperty("--hex-bottom-edge-inset",
          (metrics.maxX*metrics.baseScale*HERO_ZOOM_MIN*.5)+"px");
        bottomIllustrations.style.setProperty("--hex-bottom-screen-left",(-baseX-panX*.5)+"px");
        bottomIllustrations.style.setProperty("--hex-bottom-screen-right",
          (baseX+baseWidth-metrics.width+panX*.5)+"px");
      }
      updateBottomIllustrations();
      updateWelcomeButton();
      updateCharacterFocusMask();
      updateCharacterCopy(performance.now());
    }

    function resizeRenderer(){
      if(activeHero&&activeHero.classList.contains('is-v2-fallback')){
        syncHeroFallbackLayout();resizeQueued=false;return;
      }
      syncHeroCroppedLayerLayout();
      heroLayerStyleCache=new WeakMap();
      var width;
      var height;
      var imageWidth;
      var imageHeight;
      var overscan;
      var coverScale;
      var visibleWidth;
      var visibleHeight;

      resizeQueued=false;
      if(!activeHero||!renderer||!camera||!sourceImage){return;}

      if(!sourceImage.naturalWidth){
        sourceImage.addEventListener("load",queueResize,{once:true});
        return;
      }

      var previousScale=metrics.scale;
      width=Math.max(activeHero.clientWidth,1);
      height=Math.max(activeHero.clientHeight,1);
      var imageSize=getHeroSourceCanvasSize(sourceImage);
      imageWidth=imageSize.width;
      imageHeight=imageSize.height;
      overscan=isSp()?1.16:1.1;
      coverScale=Math.max(width/imageWidth,height/imageHeight)*overscan;
      visibleWidth=width/coverScale;
      visibleHeight=height/coverScale;

      metrics.width=width;
      metrics.height=height;
      if(!isSp()){
        var header=document.querySelector('.headermenu_type8');
        metrics.headerHeight=(header&&header.getBoundingClientRect().height)||
          parseFloat(getComputedStyle(document.documentElement)
          .getPropertyValue('--header_height'))||80;
      }
      document.documentElement.style.setProperty("--hex-hero-decoration-height",height+"px");
      metrics.imageWidth=imageWidth;
      metrics.imageHeight=imageHeight;
      metrics.baseScale=coverScale;
      /* 模型とSVGは画像の中央を共通基準にし、上下へ均等に拡大する。 */
      var baseLayerScale=parseFloat(getComputedStyle(activeHero).getPropertyValue('--hex-hero-base-layer-scale'));
      metrics.baseLayerScale=Number.isFinite(baseLayerScale)&&baseLayerScale>0?baseLayerScale:1;
      metrics.baseVisibleWidth=visibleWidth;
      metrics.baseVisibleHeight=visibleHeight;

      camera.left=-visibleWidth/2;
      camera.right=visibleWidth/2;
      camera.top=visibleHeight/2;
      camera.bottom=-visibleHeight/2;
      camera.near=.1;
      camera.far=10;
      updateZoomMetrics();
      if(ready&&!characterFocus.maskVisible&&previousScale>0){
        state.y*=previousScale/metrics.scale;
      }
      if(!ready&&!welcomeActive){state.y=0;}

      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      renderer.setSize(width,height,false);
      heroCharacterHitRect=null;
      characterCopyLayoutDirty=true;
      setCamera();
      bottomImages.forEach(function(image){
        bottomArtTravel.set(image,image.offsetHeight);
      });
      updateBottomIllustrations();
      /* SP/PC切替後のキャラクター位置指定を合成画像へ反映する。 */
      if(heroLayerImages.length&&scene){updateTextureSource(sourceImage);}
      try{
        renderer.render(scene,camera);
      }catch(error){
        createFallback(error);
        return;
      }
      if(snapshot&&!isSp()){
        snapshot.style.width=document.documentElement.clientWidth+"px";
        snapshot.style.height=metrics.height+"px";
      }
      if(welcomeStage){
        /* 実際の画面リサイズ時だけ新しい横位置・幅を測り直す。 */
        welcomeStageFixedHorizontal=null;
        if(welcomeStage.classList.contains("is-screen-fixed")){
          positionWelcomeStageOnScreen();
        }else{
          positionWelcomeStageInPanel();
        }
      }
      measureWelcome();
    }

    function queueResize(){
      if(resizeQueued){return;}
      resizeQueued=true;
      window.requestAnimationFrame(resizeRenderer);
    }

    function resetHero(withFade,completed){
      hero.classList.remove('is-returned-complete','is-clip-revealed');
      heroAnchorDeparted=false;
      /* Safariの履歴復元中の一時的な位置変化を、上方向の手動スクロールと扱わない。 */
      if(isSp()&&(spHistoryBody||spHistoryRestoring))return;
      var returningFromWelcome=welcomeActive;
      stopWelcomeReverseSnap();
      cancelWelcomeAuto();
      stopSpCircleScroll();
      stopWelcomeCircleMotion();
      spCircleReleaseScrollY=null;
      cancelAutoZoom(false);
      if(!completed&&!reduced){prepareHeroLayerPop();}
      welcomeActive=false;
      released=false;
      explored=false;
      interactionLocked=true;
      activePointers.clear();
      pinch.active=false;
      dragging=false;
      spTap.pointerId=null;
      bottomIntroProgress=0;
      state.x=0;
      state.y=0;
      state.vx=0;
      state.vy=0;
      state.zoom=completed?HERO_ZOOM_AUTO:HERO_ZOOM_INTRO_START;
      hero.classList.remove("is-exploring","is-welcome-transition");
      if(webglStage){webglStage.classList.remove("is-dragging","is-pinching");}
      if(snapshot){snapshot.remove();snapshot=null;snapshotCanvas=null;}
      if(welcomeWrap){welcomeWrap.classList.remove("is-v2-active","is-v2-complete","is-v2-circle-complete");}
      if(welcomeStage){
        welcomeStage.classList.remove("is-screen-fixed");
        welcomeStage.style.removeProperty("transform");
        welcomeStage.style.removeProperty("top");
        welcomeStageFixedHorizontal=null;
        positionWelcomeStageInPanel();
      }
      welcomeStageTop=null;
      welcomeStageScreenTop=null;
      welcomeStageExitTop=null;
      welcomeDotPending=false;
      window.clearTimeout(welcomeDotTimer);
      welcomeDotTimer=0;
      window.cancelAnimationFrame(welcomeBodyFrame);
      welcomeBodyFrame=0;
      welcomeBodyProgress=0;
      welcomeBodyTarget=0;
      welcomeBodyCompleted=false;
      welcomeBodyForced=false;
      renderWelcomeBody(0);
      welcomeBodyChars.forEach(function(character){
        character.style.opacity="0";
        character.style.removeProperty("transform");
      });
      updateZoomMetrics();
      state.y=0;
      setCamera();
      if(completed){
        // Reuse the loaded scene and restore the end state without replaying the intro.
        autoZoomPending=false;
        autoZoomPendingDelay=0;
        bottomIntroProgress=1;
        bottomIntroComplete=true;
        heroIntroCameraLocked=false;
        interactionLocked=false;
        hero.classList.remove('is-intro-playing','is-intro-departed','is-catch-waiting');
        hero.classList.add('is-intro-complete','is-subtitle-started','is-returned-complete');
        if(catchElement){
          window.clearTimeout(heroCharacterFrameTimer);
          heroCharacterFrameTimer=0;
          heroCharacterFrameStep=0;
          showHeroCharacterFrame(0);
          catchElement.classList.remove('is-catch-visible');
          catchElement.classList.add('is-exploring');
        }
        if(returningFromWelcome)document.dispatchEvent(new Event('hex:top-returned'));
        updateBottomIllustrations();
        setHeroPageLock(true);
        document.dispatchEvent(new Event('hex:hero-return-complete'));
        updateWelcomeButton();
        return;
      }
      if(returningFromWelcome){
        /* 戻った時点でキャッチなどの再生済み判定を外す。 */
        catchElement&&catchElement.classList.remove("is-catch-visible");
        document.dispatchEvent(new Event("hex:top-returned"));
      }
      revealCatch(withFade);
      setHeroPageLock(true);
      updateWelcomeButton();

      if(withFade&&webglStage){
        webglStage.classList.remove("is-resetting");
        void webglStage.offsetWidth;
        webglStage.classList.add("is-resetting");
        window.setTimeout(function(){
          if(webglStage){webglStage.classList.remove("is-resetting");}
        },720);
      }

      scheduleAutoZoom(withFade?760:0);
    }

    function captureCurrentFrame(){
      var ratio;
      if(!renderer||!webglStage){return null;}

      renderer.render(scene,camera);
      snapshot=document.createElement("div");
      snapshot.className="hex-v2-handoff";
      snapshot.style.setProperty('--hex-hero-clip-sway',getComputedStyle(hero).getPropertyValue('--hex-hero-clip-sway'));
      setHeroBackgroundGradient(snapshot,metrics.height/2+(camera.position.y-metrics.baseVisibleHeight*HERO_MODEL_LIFT)*metrics.scale,
        metrics.imageHeight*metrics.scale*metrics.baseLayerScale);
      snapshot.style.visibility="hidden";
      snapshot.setAttribute("aria-hidden","true");
      /* 楕円と各雲の見た目・重なり順を固定して丸演出へ渡す。 */
      cloudLayers.forEach(function(layer,index){
        if(index===1&&heroEllipse){snapshot.appendChild(heroEllipse.cloneNode(true));}
        var frozenClouds=layer.cloneNode(true);
        var liveClouds=layer.querySelectorAll(".hex-cloud");
        var snapshotClouds=frozenClouds.querySelectorAll(".hex-cloud");
        liveClouds.forEach(function(liveCloud,cloudIndex){
          snapshotClouds[cloudIndex].style.animation="none";
          snapshotClouds[cloudIndex].style.transform=
            getComputedStyle(liveCloud).transform;
        });
        snapshot.appendChild(frozenClouds);
      });
      if(heroEllipse&&cloudLayers.length<2){
        snapshot.appendChild(heroEllipse.cloneNode(true));
      }
      snapshotCanvas=document.createElement("canvas");
      ratio=Math.min(window.devicePixelRatio||1,2);
      snapshotCanvas.width=Math.max(1,Math.round(metrics.width*ratio));
      snapshotCanvas.height=Math.max(1,Math.round(metrics.height*ratio));
      var snapshotContext=snapshotCanvas.getContext("2d");
      [heroBackdropStage,heroClipStage].forEach(function(layer){
        if(!layer)return;
        if(layer===heroClipStage&&catchElement&&!hero.classList.contains('is-clip-revealed'))return;
        var backdrop=(layer===heroBackdropStage?layer.parentElement:layer).cloneNode(true);
        backdrop.inert=true;
        snapshot.appendChild(backdrop);
      });
      snapshotContext.drawImage(
        renderer.domElement,
        0,0,snapshotCanvas.width,snapshotCanvas.height
      );
      snapshot.appendChild(snapshotCanvas);
      if(!catchElement||hero.classList.contains('is-clip-revealed')){
        heroPlinthLabels?.forEach(function(label){snapshot.appendChild(label.cloneNode(true));});
      }
      if(bottomIllustrations){
        snapshot.appendChild(bottomIllustrations.cloneNode(true));
      }
      if(boundaryIllustrations){
        snapshot.appendChild(boundaryIllustrations.cloneNode(true));
      }
      document.body.appendChild(snapshot);
      if(!isSp()){
        /* 固定中も表示実寸を保持し、停止時の包含領域の変化で伸縮させない。 */
        var snapshotRect=snapshot.getBoundingClientRect();
        snapshot.style.width=snapshotRect.width+"px";
        snapshot.style.height=snapshotRect.height+"px";
      }
      return snapshot;
    }

    function getWelcomeCompleteTop(){
      return Math.max(0,documentTop(welcomeWrap)+measureWelcome().travel-1);
    }

    function stopSpCircleScroll(){
      if(spCircleScrollFrame){
        window.cancelAnimationFrame(spCircleScrollFrame);
        spCircleScrollFrame=0;
      }
      window.removeEventListener('pointerdown',stopSpCircleScroll,true);
      window.removeEventListener('wheel',stopSpCircleScroll,true);
      window.removeEventListener('keydown',stopSpCircleScroll,true);
    }

    function scrollSpCircleTo(target){
      var from=window.pageYOffset;
      var distance=target-from;
      var startedAt=null;

      stopSpCircleScroll();
      if(reduced||distance<=1){
        window.scrollTo(0,target);
        return;
      }
      /* 操作を始めたらブラウザ標準のタッチスクロールへ戻す。 */
      window.addEventListener('pointerdown',stopSpCircleScroll,
        {passive:true,capture:true});
      window.addEventListener('wheel',stopSpCircleScroll,
        {passive:true,capture:true});
      window.addEventListener('keydown',stopSpCircleScroll,true);

      function advance(now){
        if(startedAt===null){startedAt=now;}
        var progress=clamp((now-startedAt)/getWelcomeMoveCircleDuration(),0,1);
        window.scrollTo(0,from+distance*welcomeMoveScrollProgress(progress));
        if(progress<1){
          spCircleScrollFrame=window.requestAnimationFrame(advance);
        }else{
          stopSpCircleScroll();
        }
      }
      spCircleScrollFrame=window.requestAnimationFrame(advance);
    }

    function cancelWelcomeAuto(){
      window.clearTimeout(welcomeAutoTimer);welcomeAutoTimer=0;
      window.cancelAnimationFrame(welcomeAutoFrame);welcomeAutoFrame=0;
      welcomeAutoPhase='';
    }

    function stopWelcomeReverseSnap(){
      welcomeReverseActive=false;
      if(welcomeReverseFrame){window.cancelAnimationFrame(welcomeReverseFrame);}
      welcomeReverseFrame=0;
      welcomeReverseScrollY=null;
      document.documentElement.classList.remove('hex-welcome-reverse-snap');
    }

    /* 丸の拡大が始まったら、既存スクロール演出のままヒーローまで戻す。 */
    function startWelcomeReverseSnap(){
      if(welcomeReverseActive||!welcomeActive||!snapshot||!welcomeWrap)return;
      cancelWelcomeAuto();
      stopSpCircleScroll();
      welcomeDotPending=false;
      window.clearTimeout(welcomeDotTimer);welcomeDotTimer=0;
      welcomeReverseActive=true;
      welcomeReverseScrollY=window.pageYOffset;
      document.documentElement.classList.add('hex-welcome-reverse-snap');
      var from=window.pageYOffset,startedAt=null;
      function advance(now){
        welcomeReverseFrame=0;
        if(!welcomeReverseActive||!welcomeActive){stopWelcomeReverseSnap();return;}
        if(startedAt===null)startedAt=now;
        var progress=reduced?1:clamp((now-startedAt)/WELCOME_REVERSE_DURATION,0,1);
        var eased=1-Math.pow(1-progress,3);
        var target=Math.max(0,documentTop(hero));
        var position=from+(target-from)*eased;
        welcomeReverseScrollY=position;
        if(window.hexMotion&&typeof window.hexMotion.scrollTo==='function'){
          window.hexMotion.scrollTo(position,{immediate:true,force:true});
        }else{window.scrollTo({top:position,left:0,behavior:'instant'});}
        // 終点ではupdateScrollEffects内の従来のresetHero経路で復帰する。
        updateScrollEffects();
        if(welcomeReverseActive&&progress<1){welcomeReverseFrame=window.requestAnimationFrame(advance);}
        else{stopWelcomeReverseSnap();}
      }
      welcomeReverseFrame=window.requestAnimationFrame(advance);
    }

    function isWelcomeTitlePlaying(){
      return !isSp()&&welcomeCopy&&
        welcomeCopy.querySelector('.is-welcome-title-playing');
    }

    function startWelcomeBodyAuto(){
      if(welcomeAutoPhase!=='title'||!welcomeActive||!welcomeWrap)return;
      window.clearTimeout(welcomeAutoTimer);welcomeAutoTimer=0;
      stopSpCircleScroll();
      welcomeBodyForced=false;
      welcomeAutoPhase='body';
      var from=window.pageYOffset,startedAt=null;
      function advance(now){
        welcomeAutoFrame=0;
        if(welcomeAutoPhase!=='body'||!welcomeActive)return;
        if(startedAt===null)startedAt=now;
        var progress=reduced?1:clamp((now-startedAt)/WELCOME_BODY_AUTO_DURATION,0,1);
        // 現在の寸法から終端を求め、従来と同じスクロール連動演出だけを進める。
        var target=documentTop(welcomeWrap)+measureWelcome().travel;
        var position=from+(target-from)*progress;
        if(window.hexMotion&&typeof window.hexMotion.scrollTo==='function'){
          window.hexMotion.scrollTo(position,{immediate:true,force:true});
        }else{window.scrollTo({top:position,left:0,behavior:'instant'});}
        updateScrollEffects();
        if(progress<1){welcomeAutoFrame=window.requestAnimationFrame(advance);}
        else{
          welcomeAutoPhase='';
          cancelWelcomeAuto();
          /* 自動進行の画面下端着地も、手動スナップと同じ0.5秒の待機に揃える。 */
          var anchorPanel=window.hexHomeAnchorNav&&window.hexHomeAnchorNav.panel;
          if(anchorPanel&&Math.abs(anchorPanel.getBoundingClientRect().bottom-
            window.hexViewportHeight())<=3){
            document.dispatchEvent(new Event('hex:home-anchor-bottom-landed'));
          }
        }
      }
      welcomeAutoFrame=window.requestAnimationFrame(advance);
    }

    function queueWelcomeBodyAuto(){
      if(welcomeAutoPhase!=='circle')return;
      welcomeAutoPhase='title';
      // サブタイトルの演出がない場合も、見出しを表示する時間を確保する。
      welcomeAutoTimer=window.setTimeout(startWelcomeBodyAuto,reduced?0:1200);
    }

    function advanceWelcomeDot(){
      window.clearTimeout(welcomeDotTimer);welcomeDotTimer=0;
      if(welcomeActive&&snapshot&&window.pageYOffset>=documentTop(welcomeWrap)-2){
        scrollToWelcomeComplete();
      }
    }

    document.addEventListener('hex:welcome-subtitle-start',function(event){
      if(isSp()||event.target.closest('.hex-welcome-wrap')!==welcomeWrap)return;
      if(welcomeDotTimer){advanceWelcomeDot();}
      else{startWelcomeBodyAuto();}
    });

    document.addEventListener('hex:welcome-title-complete',function(event){
      if(event.target.closest('.hex-welcome-wrap')===welcomeWrap){queueScrollEffects();}
    });

    async function beginWelcome(autoBody,skipScroll){
      var target;
      var handoff;
      if(welcomeActive||!welcomeWrap){return;}
      cancelWelcomeAuto();
      if(autoBody===true&&!isSp())welcomeAutoPhase='circle';
      document.dispatchEvent(new Event("hex:hero-departed"));
      cancelAutoZoom(false);
      welcomeActive=true;
      state.vx=0;
      state.vy=0;
      updateWelcomeButton();
      createWelcomeStage();
      measureWelcome();
      handoff=captureCurrentFrame();
      if(handoff&&!skipScroll){
        /* 複製画像のデコード前に元ヒーローを隠すと、雲・植栽が一瞬抜ける。 */
        await Promise.all(Array.from(handoff.querySelectorAll("img")).map(function(image){
          image.loading="eager";
          return typeof image.decode==="function"
            ?image.decode().catch(function(){})
            :Promise.resolve();
        }));
        if(!welcomeActive||snapshot!==handoff||!handoff.isConnected){return;}
        handoff.style.visibility="visible";
        /* 複製側を先に描画してから元の表示を切り替え、スクロールを始める。 */
        await new Promise(function(resolve){
          window.requestAnimationFrame(function(){window.requestAnimationFrame(resolve);});
        });
        if(!welcomeActive||snapshot!==handoff||!handoff.isConnected){return;}
      }
      if(handoff&&skipScroll)handoff.style.visibility="visible";
      /*
       * 丸演出は現在フレームの複製だけを見せる。
       * 複製に成功した場合に限り元ヒーローを隠すことで、
       * WELCOMEへの移動中に同じ画像が背面を上へ流れるのを防ぐ。
       */
      if(handoff){hero.classList.add("is-welcome-transition");}
      setHeroPageLock(false);
      welcomeWrap.classList.add("is-v2-active");
      if(welcomeStage&&welcomeStageTop===null){
        /* 丸画像を表示する前に本文の完成位置と後続コンテンツの高さを確定する。 */
        var preparedMetrics=measureWelcome();
        if(isSp()){
          welcomeStageTop=getSpStageTop(false);
        }else{
          var preparedImageTop=snapshot?snapshot.getBoundingClientRect().top:0;
          welcomeStageScreenTop=Math.round(preparedImageTop+
            getWelcomeCircleGeometry(1).y-preparedMetrics.stageHeight*.5);
          welcomeStageTop=welcomeStageScreenTop-
            (documentTop(welcomePanel)-documentTop(welcomeWrap));
        }
        measureWelcome();
      }
      updateScrollEffects();
      /* 通常アンカーはWELCOMEを準備した後、呼び出し側の移動先へ進む。 */
      if(skipScroll)return;
      /* スクロール終了を待たず、外側の固定枠と表示演出の座標も同期する。 */
      if(window.hexOverlapAnchor&&window.hexOverlapAnchor.refreshLayout){
        window.hexOverlapAnchor.refreshLayout();
      }
      if(window.hexMotion&&window.hexMotion.refreshLayout){
        window.hexMotion.refreshLayout();
      }

      target=Math.max(documentTop(welcomeWrap),0);
      startWelcomeCircleMotion(target);
      if(isSp()){
        scrollSpCircleTo(target);
      }else if(window.hexMotion&&typeof window.hexMotion.scrollTo==="function"){
        window.hexMotion.scrollTo(target,{
          duration:getWelcomeMoveCircleDuration()/1000,easing:welcomeMoveScrollProgress,force:true
        });
      }else{
        window.scrollTo({top:target,behavior:reduced?"auto":"smooth"});
      }
    }

    function releaseSnapshot(releaseTravel){
      var rect;
      var wrapRect;
      if(!snapshot||released||!welcomeWrap){return;}
      rect=snapshot.getBoundingClientRect();
      if(!isSp()){
        /* 100vwへの切り替えでスクロールバー幅分だけ画像が拡大するのを防ぐ。 */
        snapshot.style.width=rect.width+"px";
        snapshot.style.height=rect.height+"px";
      }
      wrapRect=welcomeWrap.getBoundingClientRect();
      /* アンカーで終端を飛び越えても、通常スクロールと同じWELCOME内の位置へ置く。 */
      var releaseTop=isSp()?rect.top-wrapRect.top:rect.top+releaseTravel;
      snapshot.style.setProperty("--hex-v2-release-top",releaseTop+"px");
      snapshot.style.setProperty("--hex-v2-release-left",(rect.left-wrapRect.left)+"px");
      welcomeWrap.insertBefore(snapshot,welcomeWrap.firstChild);
      snapshot.classList.add("is-released");
      released=true;
      if(isSp()){
        spCircleReleaseScrollY=window.pageYOffset;
        if(welcomeDotPending){
          /* ドット移動は丸の完成位置で止め、本文だけ表示済みにする。 */
          stopSpCircleScroll();
          welcomeDotPending=false;
          welcomeDotTimer=window.setTimeout(function(){
            welcomeDotTimer=0;
            if(welcomeActive&&released){scrollToWelcomeComplete();}
          },650);
        }
      }
      welcomeWrap.classList.add("is-v2-complete");
      /* WELCOMEの高さ・固定解除後の座標で後続の表示開始位置を再計測する。 */
      document.dispatchEvent(new Event("hex:welcome-exit-ready"));
    }

    function refixSnapshot(toBody){
      if(!snapshot||!released){return;}
      /* 全画面へ戻す複製は、通常配置を解除する前にbodyへ移す。 */
      if(toBody||!welcomeWrap||!welcomeWrap.classList.contains("is-v2-circle-complete")){
        document.body.appendChild(snapshot);
      }else{
        welcomeWrap.insertBefore(snapshot,welcomeWrap.firstChild);
      }
      snapshot.classList.remove("is-released");
      snapshot.style.removeProperty("--hex-v2-release-top");
      snapshot.style.removeProperty("--hex-v2-release-left");
      released=false;
      if(welcomeWrap){welcomeWrap.classList.remove("is-v2-complete");}
    }

    function syncSnapshotLayer(circleDone){
      if(!snapshot||released||!welcomeWrap){return;}
      if(circleDone&&snapshot.parentNode!==welcomeWrap){
        welcomeWrap.insertBefore(snapshot,welcomeWrap.firstChild);
      }else if(!circleDone&&snapshot.parentNode!==document.body){
        document.body.appendChild(snapshot);
      }
    }

    /* ヒーローへナビを移した構成では、WELCOME自身の終端で固定を解除する。 */
    function getWelcomeReleaseTravel(travelMetrics,welcomeTop){
      var homeNav=window.hexHomeAnchorNav;
      if(isSp()||(homeNav&&homeNav.panel&&
        homeNav.panel.classList.contains('is-hero-anchor'))){
        return travelMetrics.travel;
      }
      /* 旧配置だけ、ナビがヘッダー下を通過するまで固定を維持する。 */
      var boundary=document.querySelector('.hex-home-anchor-panel:not(.is-hero-anchor)')||
        document.getElementById(HOME_SECTIONS.ABOUT);
      if(!boundary){return travelMetrics.travel;}
      var header=parseFloat(getComputedStyle(document.documentElement)
        .getPropertyValue('--header_height'))||80;
      return Math.max(travelMetrics.travel,
        window.pageYOffset+hexAnchorVisualBottom(boundary)-header-welcomeTop);
    }

    function updateScrollEffects(){
      if(isSp()&&spHistoryRestoring){scrollQueued=false;return;}
      var scrollY=window.pageYOffset;
      var movingUp=scrollY<lastScrollY;
      var heroTop=documentTop(hero);
      var welcomeTop=welcomeWrap?documentTop(welcomeWrap):heroTop+window.hexViewportHeight();
      var travelMetrics;
      var circleProgress;

      scrollQueued=false;
      lastScrollY=scrollY;

      if((welcomeActive||heroAnchorDeparted)&&movingUp&&scrollY<=heroTop+2){
        /* 画像と描画を再利用し、ヒーローの先頭演出へ戻す。 */
        resetHero(false,true);
        var headerHeight=parseFloat(getComputedStyle(document.documentElement)
          .getPropertyValue('--header_height'))||80;
        var target=Math.max(0,documentTop(hero)-(isSp()?headerHeight:0));
        if(window.hexMotion&&typeof window.hexMotion.scrollTo==='function'){
          window.hexMotion.scrollTo(target,{immediate:true,force:true});
        }else{
          window.scrollTo({top:target,left:0,behavior:'instant'});
        }
        window.hexHero.prepareDisplay();
        return;
      }

      if(!welcomeActive||!snapshot||!welcomeWrap){return;}

      circleProgress=clamp(
        (scrollY-heroTop)/Math.max(welcomeTop-heroTop,1),
        0,1
      );
      circleProgress=getWelcomeCircleProgress(circleProgress);
      /* 拡大する前に固定位置と親要素を確定し、途中配置を表示しない。 */
      if(movingUp&&circleProgress<.999){
        stopWelcomeCircleMotion();
        if(released){refixSnapshot(true);}
        syncSnapshotLayer(false);
        startWelcomeReverseSnap();
      }
      // 丸だけ移動開始位置を補正。見出し・本文・固定解除は従来の進行を使う。
      renderWelcomeCircle(welcomeCircleVisualProgress(circleProgress));

      travelMetrics=measureWelcome();

      if(welcomeStage&&welcomeStageTop===null&&circleProgress>=.999){
        if(isSp()){
          welcomeStageTop=getSpStageTop(true);
          welcomeStageScreenTop=welcomePanel.getBoundingClientRect().top+
            welcomeStageTop;
        }else{
          var imageCenter=snapshot.getBoundingClientRect().top+getWelcomeCircleGeometry(1).y;
          welcomeStageScreenTop=Math.round(
            imageCenter-travelMetrics.stageHeight*.5
          );
          welcomeStageTop=welcomeStageScreenTop-
            (documentTop(welcomePanel)-welcomeTop);
        }
        travelMetrics=measureWelcome();
      }
      if(isSp()&&welcomeStageTop!==null&&circleProgress>=.999){
        welcomeStageTop=getSpStageTop(true);
        travelMetrics=measureWelcome();
      }
      updateWelcomeBody(circleProgress>=.999,clamp(
        (scrollY-welcomeTop)/
          Math.max(isSp()?travelMetrics.bodyTravel:travelMetrics.travel,1),0,1
      ));
      scrollY=window.pageYOffset;
      lastScrollY=scrollY;
      var welcomeReleaseTravel=getWelcomeReleaseTravel(travelMetrics,welcomeTop);
      var scrollThroughWelcome=scrollY-welcomeTop;
      // 自動スクロールが終端に着いても、英字の再生中は丸画像とコピーを固定する。
      var holdWelcomeRelease=!released&&circleProgress>=.999&&
        scrollThroughWelcome>=welcomeReleaseTravel&&
        scrollThroughWelcome<=welcomeReleaseTravel+1&&isWelcomeTitlePlaying();
      if(welcomeStage&&welcomeStageTop!==null){
        var keepFixed=!isSp()&&circleProgress>=.999&&
          (scrollThroughWelcome<welcomeReleaseTravel||holdWelcomeRelease);
        var wasFixed=welcomeStage.classList.contains("is-screen-fixed");
        var fixedRect=wasFixed&&!keepFixed
          ?welcomeStage.getBoundingClientRect():null;
        if(wasFixed&&!keepFixed){
          /* 固定中の実際の表示位置を、そのまま通常配置へ渡す。 */
          welcomeStageExitTop=fixedRect.top-
            welcomePanel.getBoundingClientRect().top;
        }
        var stageTop=isSp()
          ?welcomeStageTop
          :keepFixed
          ?welcomeStageScreenTop
          :(welcomeStageExitTop===null
            ?welcomeStageTop+clamp(scrollThroughWelcome,0,welcomeReleaseTravel)
            :welcomeStageExitTop);
        if(keepFixed){
          welcomeStage.classList.add("is-screen-fixed");
          positionWelcomeStageOnScreen();
        }else{
          welcomeStage.classList.remove("is-screen-fixed");
          positionWelcomeStageInPanel(fixedRect);
        }
        if(welcomeStage.style.top!==stageTop+"px"){
          welcomeStage.style.top=stageTop+"px";
        }
      }
      if(welcomeDotPending&&circleProgress>=.999&&
        scrollY>=welcomeTop-1){
        welcomeDotPending=false;
        welcomeDotTimer=window.setTimeout(advanceWelcomeDot,isSp()||reduced?650:1200);
      }
      syncSnapshotLayer(circleProgress>=.999);
      welcomeWrap.classList.toggle("is-v2-circle-complete",circleProgress>=.999);
      // 丸の完成と同時に、サブタイトルの再生開始を待つ。
      if(circleProgress>=.999)queueWelcomeBodyAuto();

      if((isSp()&&circleProgress>=.999)||
        (!isSp()&&!holdWelcomeRelease&&scrollThroughWelcome>=welcomeReleaseTravel)){
        releaseSnapshot(isSp()?0:welcomeReleaseTravel);
      }else if(released){
        refixSnapshot();
      }
    }

    function queueScrollEffects(){
      if(scrollQueued){return;}
      scrollQueued=true;
      window.requestAnimationFrame(updateScrollEffects);
    }

    /* 本文を強制表示した後も、通常入力でスクロール位置への同期を再開する。
       WELCOME区間では入力をキャンセルせず、SPの慣性スクロールを維持する。 */
    function onWelcomeTouchMove(event){
      if(welcomeReverseActive){event.preventDefault();return;}
      if(event.touches.length===1){cancelWelcomeAuto();welcomeBodyForced=false;}
    }
    function onWelcomeWheel(event){
      if(welcomeReverseActive){
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if(event.deltaY){cancelWelcomeAuto();welcomeBodyForced=false;}
    }
    function onWelcomeKeyDown(event){
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
        /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(
          document.activeElement&&document.activeElement.tagName||''
        )){return;}
      if((welcomeReverseActive)&&
        /^(ArrowDown|PageDown| |ArrowUp|PageUp|Home|End)$/.test(event.key)){
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if(/^(ArrowDown|PageDown| |ArrowUp|PageUp|Home|End)$/.test(event.key)){
        cancelWelcomeAuto();
        welcomeBodyForced=false;
      }
    }

    function onWheel(event){
      var zoomDelta;
      var nextZoom;

      if(
        !ready||
        welcomeActive||
        !document.documentElement.classList.contains("hex-hero-manual-lock")||
        document.documentElement.classList.contains("hex-opening-lock")
      ){
        return;
      }
      if(hexIsDesktopHeroHeaderTarget(event.target)||
        (event.target&&event.target.closest(".hex-character-copy-stage,.hex-hero-guide,.hex-hero-card-modal"))){return;}
      if((event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))&&event.target instanceof Element&&
        event.target.closest('.hex-home-anchor-panel.is-hero-anchor > .hex-home-anchor-nav.has-anchor-scrollbar:not(.is-fixed) .hex-anchor-nav-list'))return;
      if(handledWheelEvents&&handledWheelEvents.has(event)){return;}
      if(handledWheelEvents){handledWheelEvents.add(event);}
      if(Math.abs(event.deltaX)+Math.abs(event.deltaY)<2){return;}

      event.preventDefault();
      if(interactionLocked){return;}

      if(characterFocus.maskVisible){
        if(!isSp())startCharacterFocusReturn();
        return;
      }
      cancelCharacterFocus();
      beginExplore();
      zoomDelta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)
        ?event.deltaY
        :event.deltaX;
      nextZoom=state.zoom*Math.exp(-zoomDelta*.0012);
      applyZoomAt(nextZoom,event.clientX,event.clientY);
    }

    function startDrag(pointerId,x,y){
      dragging=true;
      dragStart.pointerId=pointerId;
      dragStart.x=x;
      dragStart.y=y;
      dragStart.lastX=x;
      dragStart.lastY=y;
      dragStart.lastTime=performance.now();
      dragStart.cameraX=state.x;
      dragStart.cameraY=state.y;
      state.vx=0;
      state.vy=0;
      webglStage.classList.add("is-dragging");
    }

    function getPinchPoints(){
      return Array.from(activePointers.values()).slice(0,2);
    }

    function beginPinch(){
      var points=getPinchPoints();
      var first;
      var second;
      var midpointX;
      var midpointY;
      var dx;
      var dy;

      if(points.length<2){return;}
      if(characterFocus.maskVisible){
        if(!isSp())startCharacterFocusReturn();
        return;
      }
      first=points[0];
      second=points[1];
      midpointX=(first.x+second.x)/2;
      midpointY=(first.y+second.y)/2;
      pinch.rect=webglStage.getBoundingClientRect();
      dx=midpointX-(pinch.rect.left+pinch.rect.width/2);
      dy=midpointY-(pinch.rect.top+pinch.rect.height/2);
      pinch.active=true;
      pinch.startDistance=Math.max(
        Math.hypot(second.x-first.x,second.y-first.y),
        1
      );
      pinch.startZoom=state.zoom;
      pinch.anchorX=state.x+dx/Math.max(metrics.scale,.001);
      pinch.anchorY=state.y-dy/Math.max(metrics.scale,.001);
      dragging=false;
      spTap.pointerId=null;
      spTap.hit=false;
      state.vx=0;
      state.vy=0;
      webglStage.classList.remove("is-dragging");
      webglStage.classList.add("is-pinching");
      updateWelcomeButton();
    }

    function updatePinch(){
      var points=getPinchPoints();
      var first;
      var second;
      var midpointX;
      var midpointY;
      var distance;
      var nextZoom;
      var dx;
      var dy;

      if(!pinch.active||points.length<2){return;}
      first=points[0];
      second=points[1];
      midpointX=(first.x+second.x)/2;
      midpointY=(first.y+second.y)/2;
      distance=Math.max(Math.hypot(second.x-first.x,second.y-first.y),1);
      nextZoom=clamp(
        pinch.startZoom*(distance/pinch.startDistance),
        HERO_ZOOM_MIN,
        HERO_ZOOM_MAX
      );
      state.zoom=nextZoom;
      updateZoomMetrics();
      dx=midpointX-(pinch.rect.left+pinch.rect.width/2);
      dy=midpointY-(pinch.rect.top+pinch.rect.height/2);
      state.x=pinch.anchorX-dx/Math.max(metrics.scale,.001);
      state.y=pinch.anchorY+dy/Math.max(metrics.scale,.001);
      setCamera();
    }

    function pointerHitsCharacter(layer,u,v){
      var cached=characterAlphaPixels.get(layer);
      var canvas;
      var context;
      if(cached===undefined){
        try{
          canvas=document.createElement("canvas");
          var ratio=Math.min(1,512/Math.max(layer.naturalWidth,layer.naturalHeight));
          canvas.width=Math.max(1,Math.round(layer.naturalWidth*ratio));
          canvas.height=Math.max(1,Math.round(layer.naturalHeight*ratio));
          context=canvas.getContext("2d",{willReadFrequently:true});
          context.drawImage(layer,0,0,canvas.width,canvas.height);
          cached={width:canvas.width,height:canvas.height,
            data:context.getImageData(0,0,canvas.width,canvas.height).data};
        }catch(error){cached=null;}
        characterAlphaPixels.set(layer,cached);
      }
      if(!cached){return true;}
      var pixelX=Math.max(0,Math.min(cached.width-1,Math.floor(u*cached.width)));
      var pixelY=Math.max(0,Math.min(cached.height-1,Math.floor(v*cached.height)));
      return cached.data[(pixelY*cached.width+pixelX)*4+3]>20;
    }

    /* 透過PNGの画素で人物を探し、合成画像上の人物の中心を返す。 */
    function getHeroCharacterAt(clientX,clientY){
      if(!ready||interactionLocked||welcomeActive||!webglStage||
        !metrics.scale){return null;}
      if(!heroCharacterHitRect||heroCharacterHitScrollX!==window.pageXOffset||
        heroCharacterHitScrollY!==window.pageYOffset){
        heroCharacterHitRect=webglStage.getBoundingClientRect();
        heroCharacterHitScrollX=window.pageXOffset;
        heroCharacterHitScrollY=window.pageYOffset;
      }
      var rect=heroCharacterHitRect;
      if(clientX<rect.left||clientX>=rect.right||
        clientY<rect.top||clientY>=rect.bottom){return null;}
      if(characterFocus.maskVisible&&Math.hypot(
        clientX-rect.left-characterFocus.circleX,
        clientY-rect.top-characterFocus.circleY)>characterFocus.circleRadius){return null;}
      var imageX=metrics.imageWidth/2+state.x+
        (clientX-rect.left-rect.width/2)/metrics.scale;
      var imageY=metrics.imageHeight/2-camera.position.y+
        (clientY-rect.top-rect.height/2)/metrics.scale;
      for(var i=heroCharacterBounds.length-1;i>=0;i-=1){
        var bounds=heroCharacterBounds[i],layer=bounds.layer;
        if(!layer.complete||!layer.naturalWidth){continue;}
        var x=bounds.x,y=bounds.y,width=bounds.width,height=bounds.height;
        if(imageX>=x&&imageX<x+width&&imageY>=y&&imageY<y+height&&
          pointerHitsCharacter(getHeroCharacterFrame(layer),(imageX-x)/width,(imageY-y)/height)){
          return {x:x+width/2,y:y+height/2,kind:bounds.kind,layer:layer};
        }
      }
      return null;
    }

    /* PCのClick表示とクリック対象は、同じ透過画素判定を使う。 */
    function isHeroCharacterAt(clientX,clientY){
      return !!getHeroCharacterAt(clientX,clientY);
    }

    function playHeroHoverPop(element,property){
      if(!element.animate)return;
      element.animate([
        {[property]:1,easing:'ease-out'},
        {[property]:1.08,offset:.38,easing:'ease-in-out'},
        {[property]:1}
      ],{duration:HERO_HOVER_POP_DURATION});
    }

    hero.addEventListener('pointermove',function(event){
      var layer=null;
      if(!reduced&&ready&&!interactionLocked&&!welcomeActive&&!characterFocus.maskVisible&&
        !heroLayerPop.active&&!dragging&&!event.buttons&&event.pointerType==='mouse'){
        if(webglStage&&webglStage.contains(event.target)&&!event.target.closest('.hex-hero-card-open')){
          var character=getHeroCharacterAt(event.clientX,event.clientY);
          layer=character&&character.layer;
        }else if(activeHero&&activeHero.classList.contains('is-v2-fallback')){
          var image=event.target.closest('.hex-hero-character');
          if(image&&image.complete&&image.naturalWidth){
            var rect=image.getBoundingClientRect();
            if(rect.width&&rect.height&&pointerHitsCharacter(getHeroCharacterFrame(image),
              (event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height)){
              layer=image;
            }
          }
        }
      }
      if(layer===heroHoveredCharacter)return;
      heroHoveredCharacter=layer;
      if(!layer)return;
      if(webglStage){heroCharacterHoverPops.set(layer,performance.now());}
      else{playHeroHoverPop(layer,'scale');}
    },{passive:true});
    hero.addEventListener('pointerleave',function(){heroHoveredCharacter=null;},{passive:true});

    function onPointerDown(event){
      if(!ready||welcomeActive||event.button>0||
        (characterFocus.maskVisible&&isSp())){return;}
      if(event.target.closest('.hex-hero-card-open'))return;
      event.preventDefault();
      if(interactionLocked||characterFocus.returning){return;}

      if(!characterFocus.maskVisible){cancelCharacterFocus(true);}
      beginExplore();
      /* DevToolsのドッキングなどでSP幅でも、マウスクリックは受け付ける。 */
      if(event.pointerType==="mouse"){
        mouseTap.pointerId=event.pointerId;
        mouseTap.x=event.clientX;
        mouseTap.y=event.clientY;
        mouseTap.moved=false;
        mouseTap.character=getHeroCharacterAt(event.clientX,event.clientY);
      }

      if(event.pointerType==="touch"){
        /* DevToolsのタッチ模擬やPCのタッチ画面でも、幅に関係なく判定する。 */
        var character=getHeroCharacterAt(event.clientX,event.clientY);
        spTap.pointerId=event.pointerId;
        spTap.x=event.clientX;
        spTap.y=event.clientY;
        spTap.hit=!!character;
        spTap.character=character;
        activePointers.set(event.pointerId,{
          id:event.pointerId,
          x:event.clientX,
          y:event.clientY
        });
      }

      try{webglStage.setPointerCapture(event.pointerId);}catch(error){}

      if(event.pointerType==="touch"&&activePointers.size>=2){
        beginPinch();
        return;
      }

      startDrag(event.pointerId,event.clientX,event.clientY);
    }

    function onPointerMove(event){
      var dx;
      var dy;
      var now;
      var elapsed;

      if(characterFocus.maskVisible&&isSp()){return;}
      if(event.pointerType==="mouse"&&event.pointerId===mouseTap.pointerId&&
        Math.hypot(event.clientX-mouseTap.x,event.clientY-mouseTap.y)>
          HERO_CHARACTER_CLICK_MAX_MOVE){
        mouseTap.moved=true;
        if(characterFocus.maskVisible){
          startCharacterFocusReturn();
          return;
        }
      }

      if(event.pointerType==="touch"&&event.pointerId===spTap.pointerId&&
        Math.hypot(event.clientX-spTap.x,event.clientY-spTap.y)>
          HERO_SP_TAP_MAX_MOVE){
        spTap.hit=false;
        if(characterFocus.maskVisible){
          startCharacterFocusReturn();
          return;
        }
      }

      if(event.pointerType==="touch"&&activePointers.has(event.pointerId)){
        activePointers.set(event.pointerId,{
          id:event.pointerId,
          x:event.clientX,
          y:event.clientY
        });
      }

      if(pinch.active){
        updatePinch();
        event.preventDefault();
        return;
      }

      if(!dragging){return;}
      if(event.pointerId!==dragStart.pointerId){return;}
      dx=event.clientX-dragStart.x;
      dy=event.clientY-dragStart.y;
      state.x=dragStart.cameraX-dx/Math.max(metrics.scale,.001);
      state.y=dragStart.cameraY+dy/Math.max(metrics.scale,.001);
      setCamera();

      now=performance.now();
      elapsed=Math.max(now-dragStart.lastTime,8);
      state.vx=-(event.clientX-dragStart.lastX)/Math.max(metrics.scale,.001)*(16/elapsed);
      state.vy=(event.clientY-dragStart.lastY)/Math.max(metrics.scale,.001)*(16/elapsed);
      dragStart.lastX=event.clientX;
      dragStart.lastY=event.clientY;
      dragStart.lastTime=now;

      event.preventDefault();
    }

    function endPointer(event){
      var remaining;
      var tappedCharacter=null;

      if(event.pointerType==="touch"&&event.pointerId===spTap.pointerId){
        if(event.type==="pointerup"&&spTap.hit&&!pinch.active&&
          activePointers.size===1&&!interactionLocked&&
          Math.hypot(event.clientX-spTap.x,event.clientY-spTap.y)<=
            HERO_SP_TAP_MAX_MOVE){
          tappedCharacter=spTap.character;
          state.vx=0;
          state.vy=0;
        }
        spTap.pointerId=null;
        spTap.hit=false;
        spTap.character=null;
      }

      if(event.pointerType==="touch"){
        activePointers.delete(event.pointerId);
      }

      if(pinch.active){
        if(activePointers.size>=2){
          beginPinch();
        }else{
          pinch.active=false;
          webglStage.classList.remove("is-pinching");
          remaining=activePointers.values().next().value;
          if(remaining){
            startDrag(remaining.id,remaining.x,remaining.y);
          }else{
            dragging=false;
            webglStage.classList.remove("is-dragging");
          }
          updateWelcomeButton();
        }
      }else if(dragging&&event.pointerId===dragStart.pointerId){
        dragging=false;
        dragStart.pointerId=null;
        webglStage.classList.remove("is-dragging");
      }

      if(event.pointerType==="mouse"&&event.pointerId===mouseTap.pointerId){
        var clicked=event.type==="pointerup"&&!mouseTap.moved&&
          Math.hypot(event.clientX-mouseTap.x,event.clientY-mouseTap.y)<=
            HERO_CHARACTER_CLICK_MAX_MOVE;
        var character=clicked?mouseTap.character:null;
        mouseTap.pointerId=null;
        mouseTap.character=null;
        if(clicked){state.vx=0;state.vy=0;}
        if(character&&!interactionLocked&&!welcomeActive){
          startCharacterFocus(character);
        }
      }

      if(tappedCharacter){startCharacterFocus(tappedCharacter);}

      try{
        if(webglStage.hasPointerCapture(event.pointerId)){
          webglStage.releasePointerCapture(event.pointerId);
        }
      }catch(error){
        /* pointercancel後など、capture解除済みの場合は何もしない */
      }
    }

    /* 開発環境：DevToolsのStyles編集を検知し、カメラを動かさず合成だけ更新。 */
    function syncHeroDevStyles(now){
      if(HEX_IS_PRODUCTION||document.hidden||!ready||!heroLayerMeshes.size||
        !activeHero||!sourceImage||!sourceImage.naturalWidth){return;}
      // Live CSS inspection can wait until the camera animation or drag ends.
      if(heroLayerPop.active||characterFocus.active||autoZooming||dragging||pinch.active||state.vx||state.vy)return;
      if(now-heroDevStyleCheckedAt<150){return;}
      heroDevStyleCheckedAt=now;
      var values=[getComputedStyle(activeHero).getPropertyValue(
        "--hex-hero-base-layer-scale"
      ).trim()];
      heroLayerImages.forEach(function(layer){
        if(!layer.classList.contains("hex-hero-character")&&
          !layer.classList.contains("hex-hero-sprite")){return;}
        var style=getComputedStyle(layer);
        values.push(
          style.getPropertyValue("--hex-sprite-x").trim(),
          style.getPropertyValue("--hex-sprite-bottom").trim(),
          style.getPropertyValue("--hex-sprite-width").trim()
        );
      });
      var signature=JSON.stringify(values);
      if(signature===heroDevStyleSignature){return;}
      if(heroDevStyleSignature!==null){
        updateTextureSource(sourceImage);
      }
      heroDevStyleSignature=signature;
    }

    /* CMS登録用HTMLは元の位置で非表示にし、選択した人物だけ探索画面へ複製する。 */
    function prepareCharacterCopy(kind){
      clearCharacterCopy();
      if(!kind||!sticky){return;}
      var source=document.querySelector(".hex-"+kind+"-wrap");
      if(!source&&!isSp()){return;}
      characterCopyStage=document.createElement("div");
      characterCopyStage.className="hex-v2-welcome-copy-stage hex-character-copy-stage welcome hex-motion-auto-off";
      characterCopyStage.setAttribute("role","region");
      characterCopyStage.setAttribute("aria-label","人物紹介");
      characterCopyStage.setAttribute("aria-hidden","true");
      var copy=source&&source.querySelector(".hex-opening-copy-source,.hex-welcome-copy");
      var contents=source&&source.querySelector(".welcome_contents");
      if(copy){
        copy=copy.cloneNode(true);
        copy.classList.add("hex-handoff-copy","hex-welcome-copy","hex-welcome-final-copy","is-copy-active");
        characterCopyStage.appendChild(copy);
      }
      if(contents){characterCopyStage.appendChild(contents.cloneNode(true));}
      sticky.appendChild(characterCopyStage);
      if(window.hexRegisterMainTitle){
        window.hexRegisterMainTitle(characterCopyStage.querySelector('.hex-opening-sub'));
      }
      characterCopyChars=prepareCopyBody(characterCopyStage.querySelector(".text"));
      renderCopyBody(characterCopyChars,0);
      if(window.ResizeObserver){
        characterCopySizeObserver=new ResizeObserver(function(){characterCopyLayoutDirty=true;});
        characterCopySizeObserver.observe(characterCopyStage);
        Array.from(characterCopyStage.children).forEach(function(child){
          characterCopySizeObserver.observe(child);
        });
      }
    }

    function restoreCharacterPhoto(){
      if(!characterPhotoAnchor){return;}
      var photo=heroSection.parentElement;
      characterPhotoAnchor.replaceWith(heroSection);
      characterPhotoAnchor=null;
      photo.remove();
      heroRenderDirty=true;
    }

    function clearCharacterCopy(){
      restoreCharacterPhoto();
      if(characterCopySizeObserver){characterCopySizeObserver.disconnect();characterCopySizeObserver=null;}
      if(characterCopyStage){
        characterCopyStage.dispatchEvent(new CustomEvent("hex:character-copy-reset",{bubbles:true}));
        if(window.hexUnregisterMainTitle){
          window.hexUnregisterMainTitle(characterCopyStage.querySelector('.hex-opening-sub'));
        }
        characterCopyStage.remove();
      }
      characterCopyStage=null;
      characterCopyChars=[];
      characterCopyShownAt=0;
      characterCopyBodyAt=0;
      characterCopyVisible=false;
      characterCopyLayoutDirty=true;
      characterCopyBodyComplete=false;
    }

    function updateCharacterCopy(now){
      if(!characterCopyStage){return;}
      if(characterFocus.returning||!characterFocus.maskVisible){
        restoreCharacterPhoto();
        characterCopyStage.classList.remove("is-visible");
        characterCopyStage.setAttribute("aria-hidden","true");
        return;
      }
      var mobile=isSp();
      if(characterFocus.rawProgress<(mobile?1:.999)){return;}
      // Camera/ellipse writes must not be followed by a forced layout each frame.
      if(characterCopyLayoutDirty){
        characterCopyLayoutDirty=false;
        var circle=getWelcomeCircleGeometry(1);
        if(mobile){
          /* 丸画像を本文の前に置き、同じスクロール枠内で動かす。 */
          var photo=characterCopyStage.querySelector(".hex-character-scroll-photo");
          if(!photo){
            photo=document.createElement("div");
            photo.className="hex-character-scroll-photo";
            photo.setAttribute("aria-hidden","true");
            photo.inert=true;
            characterPhotoAnchor=document.createComment("hero photo position");
            heroSection.before(characterPhotoAnchor);
            characterCopyStage.prepend(photo);
            photo.appendChild(heroSection);
            heroRenderDirty=true;
          }
          photo.style.height=(circle.y+circle.radius+24)+"px";
          characterCopyStage.style.removeProperty("top");
          characterCopyStage.style.removeProperty("max-height");
        }else{
          restoreCharacterPhoto();
          var top=Math.max(16,circle.y-characterCopyStage.scrollHeight*.5);
          characterCopyStage.style.top=top+"px";
          characterCopyStage.style.maxHeight=Math.max(1,metrics.height-top-88)+"px";
        }
      }
      if(mobile&&!characterCopyBodyComplete){
        renderCopyBody(characterCopyChars,1);
        characterCopyBodyComplete=true;
      }
      if(!characterCopyVisible){
        characterCopyVisible=true;
        characterCopyShownAt=now;
        characterCopyStage.classList.add("is-visible");
        characterCopyStage.setAttribute("aria-hidden","false");
        characterCopyStage.dispatchEvent(new CustomEvent("hex:character-copy-show",{bubbles:true}));
      }
      if(mobile){return;}
      /* サブタイトル開始と同期。演出ライブラリ未使用時にも本文を表示する。 */
      if(!characterCopyBodyAt&&now-characterCopyShownAt>=(reduced?0:1200)){
        characterCopyBodyAt=now;
      }
      if(characterCopyBodyAt&&!characterCopyBodyComplete){
        var bodyProgress=reduced?1:clamp((now-characterCopyBodyAt)/1000,0,1);
        renderCopyBody(characterCopyChars,bodyProgress);
        characterCopyBodyComplete=bodyProgress>=1;
      }
    }

    document.addEventListener("hex:character-subtitle-start",function(event){
      if(characterCopyStage&&characterCopyStage.contains(event.target)&&!characterCopyBodyAt){
        characterCopyBodyAt=performance.now();
      }
    });

    function cancelCharacterFocus(keepMask){
      characterFocus.active=false;
      characterFocus.returning=false;
      mouseTap.pointerId=null;
      mouseTap.character=null;
      if(!keepMask){
        var wasFocused=characterFocus.maskVisible;
        characterFocus.maskVisible=false;
        if(heroTreeSwayPausedAt!==null){
          if(heroTreeSwayStart!==null)heroTreeSwayStart+=performance.now()-heroTreeSwayPausedAt;
          heroTreeSwayPausedAt=null;
        }
        clearCharacterCopy();
        document.documentElement.classList.remove("hex-character-focus-active");
        if(characterFocusMask){characterFocusMask.style.display="none";}
        updateWelcomeButton();
        if(wasFocused)queueHeroCharacterFrame();
      }
    }

    function startCharacterFocus(character){
      if(characterFocus.maskVisible){return;}
      cancelAutoZoom(true);
      prepareCharacterCopy(character.kind);
      characterFocus.started=performance.now();
      characterFocus.fromX=state.x;
      characterFocus.fromY=state.y;
      characterFocus.fromZoom=state.zoom;
      characterFocus.targetX=character.x-metrics.imageWidth/2;
      characterFocus.targetY=metrics.imageHeight/2-character.y-
        metrics.baseVisibleHeight*HERO_INITIAL_OFFSET_Y;
      characterFocus.active=true;
      characterFocus.maskVisible=true;
      heroTreeSwayPausedAt=characterFocus.started;
      window.clearTimeout(heroCharacterFrameTimer);
      heroCharacterFrameTimer=0;
      document.documentElement.classList.add("hex-character-focus-active");
      characterFocus.progress=0;
      characterFocus.rawProgress=0;
      characterFocus.returning=false;
      state.vx=0;
      state.vy=0;
      updateCharacterFocusMask();
      updateWelcomeButton();
      if(reduced){
        advanceCharacterFocus(characterFocus.started+getWelcomeCircleDuration());
        setCamera();
      }
    }

    function startCharacterFocusReturn(){
      if(!characterFocus.maskVisible||characterFocus.returning){return;}
      characterFocus.returning=true;
      characterFocus.returnFrom=characterFocus.rawProgress;
      characterFocus.started=performance.now();
      characterFocus.active=true;
      mouseTap.pointerId=null;
      mouseTap.character=null;
      spTap.pointerId=null;
      spTap.hit=false;
      spTap.character=null;
      dragging=false;
      pinch.active=false;
      dragStart.pointerId=null;
      if(webglStage){webglStage.classList.remove("is-dragging","is-pinching");}
      state.vx=0;state.vy=0;
      updateWelcomeButton();
      updateCharacterCopy(performance.now());
      if(reduced){
        advanceCharacterFocus(characterFocus.started+WELCOME_REVERSE_DURATION);
        setCamera();
      }
    }

    function advanceCharacterFocus(now){
      var duration=characterFocus.returning?WELCOME_REVERSE_DURATION:getWelcomeCircleDuration();
      var progress=reduced?1:clamp((now-characterFocus.started)/duration,0,1);
      if(!characterFocus.returning&&!isSp()){
        progress=getWelcomeCircleScrollProgress(progress);
      }
      /* 復帰時はWELCOMEと同じ減速で、生の進行率を巻き戻す。 */
      var raw=characterFocus.returning
        ?characterFocus.returnFrom*Math.pow(1-progress,3):progress;
      var eased=characterFocus.returning?raw*raw*(3-2*raw):getWelcomeCircleProgress(raw);
      characterFocus.rawProgress=raw;
      characterFocus.progress=eased;
      var circle=getWelcomeCircleGeometry(1);
      var scale=metrics.baseScale*HERO_ZOOM_MAX;
      var targetX=characterFocus.targetX+(metrics.width*.5-circle.x)/scale;
      var targetY=characterFocus.targetY+(circle.y-metrics.height*.5)/scale;
      state.zoom=characterFocus.fromZoom+(HERO_ZOOM_MAX-characterFocus.fromZoom)*eased;
      updateZoomMetrics();
      state.x=characterFocus.fromX+(targetX-characterFocus.fromX)*eased;
      state.y=characterFocus.fromY+(targetY-characterFocus.fromY)*eased;
      state.vx=0;
      state.vy=0;
      if(progress>=1){
        if(characterFocus.returning){cancelCharacterFocus();}
        else{characterFocus.active=false;}
      }
    }

    /* 円の外側だけに淡いモノクロのフィルターを重ねる。 */
    function updateCharacterFocusMask(){
      if(!characterFocus.maskVisible||!heroSection){return;}
      var width=metrics.width,height=metrics.height;
      var circle=getWelcomeCircleGeometry(characterFocus.progress);
      var x=circle.x,y=circle.y,radius=circle.radius;
      characterFocus.circleX=x;
      characterFocus.circleY=y;
      characterFocus.circleRadius=radius;
      if(!characterFocusMask){
        characterFocusMask=document.createElement("div");
        characterFocusMask.className="hex-character-focus-mask";
        characterFocusMask.setAttribute("aria-hidden","true");
        heroSection.appendChild(characterFocusMask);
      }
      characterFocusMask.style.display="block";
      var d="M0 0H"+width+"V"+height+"H0Z M"+(x-radius)+" "+y+
        "a"+radius+" "+radius+" 0 1 0 "+(radius*2)+" 0a"+
        radius+" "+radius+" 0 1 0 "+(-radius*2)+" 0Z";
      characterFocusMask.style.clipPath='path(evenodd, "'+d+'")';
    }

    // Skip GPU work while the hero is outside the viewport.
    var heroRenderVisible=true;
    var heroRenderDirty=true;
    var heroTreeSwayStart=null;
    var heroTreeSwayPausedAt=null;
    if(window.IntersectionObserver){
      var heroRenderObserver=new IntersectionObserver(function(changes){
        heroRenderVisible=changes[changes.length-1].isIntersecting;
      },{rootMargin:'100px 0px'});
      heroRenderObserver.observe(hero);
    }
    function renderLoop(){
      if(!document.hidden&&heroRenderVisible&&renderer&&camera&&scene){
        var frameTime=performance.now();
        advanceHeroLayerPop(frameTime);
        if(!reduced&&heroTreeLayers.size)updateHeroTreeSway(frameTime);
        if(!HEX_IS_PRODUCTION){syncHeroDevStyles(performance.now());}
        if(!heroIntroCameraLocked&&!dragging&&!pinch.active&&!autoZooming&&!welcomeActive){
          if(characterFocus.active){
            advanceCharacterFocus(performance.now());
            setCamera();
          }else{
            var moving=state.vx!==0||state.vy!==0;
            state.x+=state.vx;
            state.y+=state.vy;
            state.vx*=.91;
            state.vy*=.91;
            if(Math.abs(state.vx)<.002){state.vx=0;}
            if(Math.abs(state.vy)<.002){state.vy=0;}
            /* 停止中のカメラ・装飾更新を避け、人物本文の時間進行は維持する。 */
            if(moving){
              setCamera();
            }else{
              if(characterCopyStage){updateCharacterCopy(performance.now());}
            }
          }
        }
        if(heroCharacterHoverPops.size){
          var now=performance.now();
          heroCharacterHoverPops.forEach(function(start,layer){
            var entry=heroLayerMeshes.get(layer);
            var progress=Math.min(1,(now-start)/HERO_HOVER_POP_DURATION);
            if(!entry||progress===1)heroCharacterHoverPops.delete(layer);
            if(!entry)return;
            var scale=getHeroLayerPopScale(layer)*(1+.08*Math.sin(Math.PI*progress));
            entry.pivot.scale.set(scale,scale,1);
            heroRenderDirty=true;
          });
        }
        // Layer textures remain on the GPU; CSS animations
        // keep animating without redrawing an unchanged WebGL canvas.
        if(heroRenderDirty){
          try{
            renderer.render(scene,camera);
            if(heroLayerPop.active&&heroLayerPop.started!==null&&webglStage){
              webglStage.classList.remove('is-layer-pop-pending');
            }
            heroRenderDirty=false;
          }catch(error){
            createFallback(error);
            return;
          }
        }
      }
      renderFrameId=window.requestAnimationFrame(renderLoop);
    }

    function finishHeroLayerPop(){
      heroLayerPop.active=false;
      heroLayerPop.started=null;
      if(webglStage)webglStage.classList.remove('is-layer-pop-pending');
      updateHeroLayerTransforms();
      queueHeroCharacterFrame();
    }

    function prepareHeroLayerPop(){
      // Keep only the static layers visible while the intro is waiting to start.
      heroImageIntroReady=false;
      heroLayerPop.active=true;
      heroLayerPop.started=null;
      heroLayerPop.elapsed=0;
      heroLayerPop.lastFrame=-1;
      heroLayerStyleCache=new WeakMap();
      window.clearTimeout(heroCharacterFrameTimer);
      heroCharacterFrameTimer=0;
      heroCharacterFrameStep=0;
      showHeroCharacterFrame(0);
      updateHeroLayerTransforms();
    }

    function loadHeroCharacterFrames(layer){
      if(reduced||!layer.matches('.hex-hero-character')||
        layer.matches('.hex-hero-character--family')||!layer.src||heroCharacterFrames.has(layer))return;
      var source=new URL(layer.src);
      var firstFrame=/\/(aluminum|pruning|sakan|block|supervisor)1\.webp$/i;
      if(!firstFrame.test(source.pathname))return;
      var animation={images:null,index:0};
      heroCharacterFrames.set(layer,animation);
      var images=[2,3].map(function(number){
        return new Promise(function(resolve,reject){
          var frame=new Image();
          if(layer.crossOrigin!==null)frame.crossOrigin=layer.crossOrigin;
          frame.onload=function(){
            if(typeof frame.decode==='function'){frame.decode().then(function(){resolve(frame);},reject);}
            else{resolve(frame);}
          };
          frame.onerror=reject;
          var url=new URL(source.href);
          url.pathname=url.pathname.replace(firstFrame,function(match,character){
            return '/'+character+number+'.webp';
          });
          frame.src=url.href;
        });
      });
      Promise.all(images).then(function(frames){
        animation.images=[layer].concat(frames);
        var entry=heroLayerMeshes.get(layer);
        if(entry)prepareHeroCharacterFrameMaps(entry,animation.images);
        queueHeroCharacterFrame();
      }).catch(function(){
        // A missing frame leaves the original character visible.
      });
    }

    function getHeroCharacterFrame(layer){
      var animation=heroCharacterFrames.get(layer);
      return animation&&animation.images?animation.images[animation.index]:layer;
    }

    function heroCharacterFramesMatch(images){
      var original=images[0];
      return original.naturalWidth>0&&images.slice(1).every(function(frame){
        return frame.naturalWidth===original.naturalWidth&&frame.naturalHeight===original.naturalHeight;
      });
    }

    function prepareHeroCharacterFrameMaps(entry,images){
      if(!heroCharacterFramesMatch(images))return;
      var maps=[entry.baseMap];
      try{
        images.slice(1).forEach(function(frame){
          var map=createHeroLayerTexture(frame,window.THREE);
          maps.push(map);
          renderer.initTexture(map);
          pointerHitsCharacter(frame,0,0);
        });
        entry.frameMaps=maps;
      }catch(error){
        maps.slice(1).forEach(function(map){map.dispose();});
      }
    }

    function showHeroCharacterFrame(index){
      heroCharacterFrames.forEach(function(animation,layer){
        if(!animation.images||animation.index===index)return;
        var entry=heroLayerMeshes.get(layer);
        if(entry){
          if(!entry.frameMaps)return;
          entry.mesh.material.map=entry.frameMaps[index];
        }else if(activeHero&&activeHero.classList.contains('is-v2-fallback')){
          if(!heroCharacterFramesMatch(animation.images))return;
          if(index===0){layer.style.removeProperty('content');}
          else{layer.style.setProperty('content','url('+JSON.stringify(animation.images[index].src)+')');}
        }else{return;}
        animation.index=index;
        heroLayerPreviewCache=null;
        heroRenderDirty=true;
      });
    }

    function heroCharacterFramesWaitingForTitle(){
      return catchElement&&hero.classList.contains('is-returned-complete')&&
        !hero.classList.contains('is-clip-revealed');
    }

    hero.addEventListener('hex:hero-clips-revealed',function(){
      heroCharacterFrameStep=1;
      showHeroCharacterFrame(HERO_CHARACTER_FRAME_ORDER[heroCharacterFrameStep]);
      queueHeroCharacterFrame();
    });

    function queueHeroCharacterFrame(){
      if(heroCharacterFrameTimer||heroCharacterFramesWaitingForTitle()||
        heroLayerPop.active||characterFocus.maskVisible||!Array.from(heroCharacterFrames.values()).some(function(animation){
        return animation.images;
      }))return;
      heroCharacterFrameTimer=window.setTimeout(function(){
        heroCharacterFrameTimer=0;
        if(!ready||!hero.isConnected||heroCharacterFramesWaitingForTitle())return;
        if(!document.hidden&&heroRenderVisible&&!welcomeActive&&!heroAnchorDeparted&&
          !document.documentElement.classList.contains('hex-opening-lock')){
          heroCharacterFrameStep=(heroCharacterFrameStep+1)%HERO_CHARACTER_FRAME_ORDER.length;
          showHeroCharacterFrame(HERO_CHARACTER_FRAME_ORDER[heroCharacterFrameStep]);
        }
        queueHeroCharacterFrame();
      },HERO_CHARACTER_FRAME_MS);
    }

    function heroLayerPopDuration(index){
      return HERO_LAYER_POP_DURATIONS[Math.min(index,HERO_LAYER_POP_DURATIONS.length-1)];
    }

    function heroLayerPopStart(index){
      var elapsed=0;
      for(var i=0;i<index;i+=1){elapsed+=heroLayerPopDuration(i);}
      return elapsed;
    }

    function advanceHeroLayerPop(now){
      if(!heroLayerPop.active||heroLayerPop.started===null)return;
      var duration=heroLayerPopStart(heroLayerPopGroupCount);
      heroLayerPop.elapsed=Math.max(0,now-heroLayerPop.started);
      if(heroLayerPop.elapsed>=duration){finishHeroLayerPop();return;}
      // Only GPU transforms change during the pop, at the display's frame rate.
      updateHeroLayerTransforms();
    }

    function getHeroLayerCrop(layer){
      var name=(layer.currentSrc||layer.src||'').split(/[?#]/)[0].split('/').pop();
      var crop=HERO_LAYER_CROPS[name];
      // Older house exports can still be served from the browser cache.
      if(name==='house.webp'&&((layer.naturalWidth===1958&&layer.naturalHeight===666)||
        (layer.naturalWidth===979&&layer.naturalHeight===333))){
        return {originalWidth:2048,originalHeight:1265,x:533,y:342,width:979,height:333};
      }
      if(name==='house.webp'&&((layer.naturalWidth===2880&&layer.naturalHeight===982)||
        (layer.naturalWidth===1440&&layer.naturalHeight===491))){
        return {originalWidth:3000,originalHeight:1854,x:777,y:508,width:1440,height:491};
      }
      // Accept both cached full-size assets and newly cropped assets during deployment.
      if(!crop)return null;
      var density=layer.naturalWidth/crop.width;
      return (density===1||density===2)&&layer.naturalHeight===crop.height*density?crop:null;
    }

    function getHeroSourceCanvasSize(image){
      var crop=getHeroLayerCrop(image);
      return crop?{width:crop.originalWidth,height:crop.originalHeight}
        :{width:image.naturalWidth,height:image.naturalHeight};
    }

    function syncHeroCroppedLayerLayout(){
      if(activeHero&&activeHero.classList.contains('is-v2-fallback')){
        syncHeroFallbackLayout();return;
      }
      heroLayerImages.forEach(function(layer){
        var crop=getHeroLayerCrop(layer);
        if(!crop||!layer.parentElement)return;
        var box=layer.parentElement;
        var width=box.clientWidth,height=box.clientHeight;
        if(!width||!height)return;
        var scale=Math.max(width/crop.originalWidth,height/crop.originalHeight);
        var left=(width-crop.originalWidth*scale)/2+crop.x*scale;
        var top=crop.y*scale;
        layer.style.position='absolute';
        layer.style.inset='auto';
        layer.style.left=left+'px';layer.style.top=top+'px';
        layer.style.width=crop.width*scale+'px';
        layer.style.height=crop.height*scale+'px';
        layer.style.objectFit='fill';
        layer.style.transformOrigin=(width/2-left)+'px '+(height/2-top)+'px';
      });
    }

    function drawHeroLayerImage(context,layer,x,y,width,height){
      var crop=getHeroLayerCrop(layer);
      if(crop){
        context.drawImage(layer,x+width*crop.x/crop.originalWidth,y+height*crop.y/crop.originalHeight,
          width*crop.width/crop.originalWidth,height*crop.height/crop.originalHeight);
      }else{
        context.drawImage(getHeroCharacterFrame(layer),x,y,width,height);
      }
    }

    function drawHeroLayer(context,layer,x,y,width,height,index){
      if(!heroLayerPop.active||layer.matches(HERO_LAYER_STATIC_SELECTOR)){
        drawHeroLayerImage(context,layer,x,y,width,height);return;
      }
      if(heroLayerPopOrder.has(layer)){index=heroLayerPopOrder.get(layer);}
      var progress=clamp((heroLayerPop.elapsed-heroLayerPopStart(index))/
        heroLayerPopDuration(index),0,1);
      if(progress<=0)return;
      if(progress>=1){drawHeroLayerImage(context,layer,x,y,width,height);return;}
      var peak=.46666667;
      var scale=progress<peak
        ?1.10*(1-Math.pow(1-progress/peak,3))
        :1.10-.10*(1-Math.pow(1-(progress-peak)/(1-peak),3));
      context.save();
      context.translate(x+width/2,y+height/2);
      context.scale(scale,scale);
      drawHeroLayerImage(context,layer,-width/2,-height/2,width,height);
      context.restore();
    }

    function getHeroLayerDrawStyle(layer){
      var cached=heroLayerPop.active&&heroLayerStyleCache.get(layer);
      if(cached)return cached;
      var style=getComputedStyle(layer);
      var values={};
      ['--hex-hero-base-layer-scale','--hex-sprite-x','--hex-sprite-bottom','--hex-sprite-width'].forEach(function(name){
        values[name]=style.getPropertyValue(name);
      });
      if(heroLayerPop.active)heroLayerStyleCache.set(layer,values);
      return values;
    }

    function getHeroLayerRect(layer,imageWidth,imageHeight,baseScale,visibleHeight=metrics.baseVisibleHeight){
      if(layer.matches(HERO_BACKDROP_SELECTOR)){
        var cloudWidth=3000,cloudHeight=1000;
        var centerY=imageHeight/2;
        if(layer.classList.contains('hex-hero-clip')){
          var clipHeight=800;
          return {x:(imageWidth-cloudWidth)/2,y:centerY-300-clipHeight,
            width:cloudWidth,height:clipHeight};
        }
        return {
          x:(imageWidth-cloudWidth)/2,
          y:layer.classList.contains('hex-hero-cloud--top')
            ?centerY-400-cloudHeight:centerY+100,
          width:cloudWidth,height:cloudHeight
        };
      }
      var width=imageWidth*baseScale,height=imageHeight*baseScale;
      var x=(imageWidth-width)/2,y=(imageHeight-height)/2;
      if(layer.matches('.hex-hero-character,.hex-hero-sprite')){
        var style=getHeroLayerDrawStyle(layer);
        width=imageWidth*parseFloat(style['--hex-sprite-width'])/100;
        height=width*layer.naturalHeight/layer.naturalWidth;
        x=imageWidth*parseFloat(style['--hex-sprite-x'])/100;
        y=imageHeight-imageHeight*parseFloat(style['--hex-sprite-bottom'])/100-height;
      }
      return {
        x:imageWidth/2+(x-imageWidth/2)*HERO_MODEL_SCALE,
        y:imageHeight/2+(y-imageHeight/2)*HERO_MODEL_SCALE-visibleHeight*HERO_MODEL_LIFT,
        width:width*HERO_MODEL_SCALE,
        height:height*HERO_MODEL_SCALE
      };
    }

    function getHeroBackdropOrigin(){
      return {
        x:metrics.width/2-(metrics.imageWidth/2+state.x)*metrics.scale,
        y:metrics.height/2-(metrics.imageHeight/2-camera.position.y)*metrics.scale
      };
    }

    function getHeroPlinthLabelLines(source,mobile){
      var copy=source.cloneNode(true);
      var inactiveBreak=mobile?'[hex-pc]':'[hex-sp]';
      copy.querySelectorAll('br').forEach(function(br){
        br.replaceWith(br.matches(inactiveBreak)?' ':'\n');
      });
      return copy.textContent.split(/\r?\n/).map(function(line){return line.trim();}).filter(Boolean);
    }

    function appendHeroPlinthLabelLines(label,lines,device){
      var group=document.createElement('span');
      group.className='hex-hero-plinth-label-lines';
      if(device)group.dataset.device=device;
      lines.forEach(function(text){
        var line=document.createElement('span');
        line.className='hex-hero-plinth-label-line';
        line.textContent=text;
        line.dataset.heading=text;
        group.appendChild(line);
      });
      label.appendChild(group);
    }

    function createHeroPlinthLabel(source,side){
      if(!source&&(side==='left'||!sourceImage.classList.contains('hex-hero-plinth-image')))return null;
      var lines=source?getHeroPlinthLabelLines(source,false):['Exterior','And Garden'];
      if(!lines.length)return null;
      var label=document.createElement('span');
      label.className='hex-hero-plinth-label';
      label.dataset.side=side;
      var x=Number(source?.dataset.x);
      var y=Number(source?.dataset.y);
      label.dataset.x=Number.isFinite(x)?x:(side==='left'?-90:100);
      label.dataset.y=Number.isFinite(y)?y:(side==='left'?-50:-60);
      if(source){
        ['angle','size','cutout','upper','lower','shadow'].forEach(function(property){
          var name='--hex-hero-plinth-'+property;
          var value=source.style.getPropertyValue(name);
          if(value)label.style.setProperty(name,value);
        });
      }
      var mobileLines=source&&source.querySelector('br[hex-pc],br[hex-sp]')
        ?getHeroPlinthLabelLines(source,true):null;
      if(mobileLines&&lines.join('\n')!==mobileLines.join('\n')){
        appendHeroPlinthLabelLines(label,lines,'pc');
        appendHeroPlinthLabelLines(label,mobileLines,'sp');
      }else{
        appendHeroPlinthLabelLines(label,lines);
      }
      return label;
    }

    function mountHeroPlinthLabels(container){
      var sources=Array.from(activeHero.querySelectorAll('.hex-hero-plinth-label-source'));
      var labels=['left','right'].map(function(side){
        var source=sources.find(function(element){return element.dataset.side===side;});
        if(!source&&side==='right'){
          source=sources.find(function(element){return !element.dataset.side;});
        }
        return createHeroPlinthLabel(source,side);
      }).filter(Boolean);
      labels.forEach(function(label){container.appendChild(label);});
      return labels;
    }

    function layoutHeroPlinthLabels(rect,left,top,scale,zoom=HERO_ZOOM_AUTO){
      // Scale the offsets from the initial view so the label stays anchored to the model.
      var offsetScale=zoom/HERO_ZOOM_AUTO;
      heroPlinthLabels.forEach(function(label){
        var anchor=label.dataset.side==='left'?.16:.84;
        var x=left+(rect.x+rect.width*anchor)*scale+Number(label.dataset.x)*offsetScale;
        var y=top+(rect.y+rect.height*.72)*scale+Number(label.dataset.y)*offsetScale;
        label.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) '+
          'rotate(var(--hex-hero-plinth-angle)) scale('+rect.width*scale/1500+') '+
          'perspective(450px) rotateY(var(--hex-hero-plinth-yaw)) skewX(var(--hex-hero-plinth-skew))';
      });
    }

    function createHeroBackdropStage(modelStage){
      var sources=Array.from(activeHero.querySelectorAll(HERO_BACKDROP_SOURCE_SELECTOR));
      if(!sources.length)return;
      var size=getHeroSourceCanvasSize(sourceImage);
      heroBackdropStage=document.createElement("div");
      heroBackdropStage.className="hex-hero-backdrop-stage hex-hero-cloud-stage";
      if(sources.some(function(source){return source.classList.contains("hex-hero-clip");})){
        var clipReveal=document.createElement("div");
        clipReveal.className="hex-hero-clip-reveal";
        heroClipStage=document.createElement("div");
        heroClipStage.className="hex-hero-backdrop-stage";
        clipReveal.appendChild(heroClipStage);
        modelStage.appendChild(clipReveal);
      }
      sources.forEach(function(source){
        var rect=getHeroLayerRect(source,size.width,size.height,1);
        var image=source.cloneNode(false);
        image.removeAttribute("id");
        image.removeAttribute("style");
        image.loading="eager";
        image.style.left=rect.x+"px";
        image.style.top=rect.y+"px";
        image.style.width=rect.width+"px";
        image.style.height=rect.height+"px";
        var stage=source.classList.contains("hex-hero-clip")?heroClipStage:heroBackdropStage;
        stage.appendChild(image);
      });
      placeHeroClipLayers();
      var cloudFrame=document.createElement('div');
      cloudFrame.className='hex-hero-cloud-frame';
      cloudFrame.appendChild(heroBackdropStage);
      webglStage.appendChild(cloudFrame);
    }

    function layoutHeroClipLayers(clip,imageWidth,imageHeight,left,top,scale){
      var rect=getHeroLayerRect(clip,imageWidth,imageHeight,1);
      var transform="translate3d("+(left+rect.x*scale)+"px,"+
        (top+rect.y*scale)+"px,0) scale("+scale+")";
      if(heroClipCards)heroClipCards.style.transform=transform;
      if(heroClipPegs)heroClipPegs.style.transform=transform;
    }

    function placeHeroClipLayers(){
      if(!activeHero)return;
      var clip=activeHero.querySelector('.hex-hero-scene > .hex-hero-clip');
      if(!clip)return;
      var backdropClip=heroClipStage&&heroClipStage.querySelector('.hex-hero-clip');
      var rope=backdropClip||clip;
      if(!heroClipPegs){
        heroClipPegs=document.createElement('div');
        heroClipPegs.className='hex-hero-clip-pegs';
        heroClipPegs.setAttribute('aria-hidden','true');
        for(var i=0;i<6;i++){
          var peg=document.createElement('span');
          peg.className='hex-hero-clip-peg';
          heroClipPegs.appendChild(peg);
        }
      }
      if(heroClipCards)rope.before(heroClipCards);
      rope.after(heroClipPegs);
      if(backdropClip){
        var size=getHeroSourceCanvasSize(sourceImage);
        layoutHeroClipLayers(clip,size.width,size.height,0,0,1);
      }
    }

    function setupHeroCardModal(grid){
      Array.from(grid.children).slice(0,6).forEach(function(card){
        var title=card.querySelector('.hex-card-title-text')||card.querySelector('.hex-card-title');
        var label=title?title.textContent.trim():'';
        var button=document.createElement('button');
        button.type='button';
        button.className='hex-hero-card-open';
        button.setAttribute('aria-haspopup','dialog');
        button.setAttribute('aria-label',label?label+'を拡大表示':'カードを拡大表示');
        card.querySelectorAll('a[href]').forEach(function(link){link.inert=true;});
        button.addEventListener('pointerenter',function(event){
          if(!reduced&&ready&&!welcomeActive&&!characterFocus.maskVisible&&
            !dragging&&!event.buttons&&event.pointerType==='mouse'){
            playHeroHoverPop(card,'--hex-hero-card-hover-scale');
          }
        },{passive:true});
        button.addEventListener('click',function(){
          if(ready&&!welcomeActive&&!characterFocus.maskVisible){
            openHeroCardModal(card,button,label);
          }
        });
        card.appendChild(button);
      });
    }

    function openHeroCardModal(card,trigger,label){
      if(!heroCardModal){
        heroCardModal=document.createElement('dialog');
        heroCardModal.className='hex-hero-card-modal';
        heroCardModal.setAttribute('data-lenis-prevent','');
        heroCardModal.innerHTML='<div class="hex-hero-card-modal-panel">'+
          '<button class="hex-hero-card-modal-close" type="button" aria-label="閉じる" autofocus>×</button>'+
          '<div class="hex-hero-card-modal-content"></div></div>';
        heroCardModal.querySelector('button').addEventListener('click',function(){heroCardModal.close();});
        heroCardModal.addEventListener('click',function(event){
          if(event.target===heroCardModal)heroCardModal.close();
        });
        document.body.appendChild(heroCardModal);
      }
      if(heroCardModal.open)return;
      var content=heroCardModal.querySelector('.hex-hero-card-modal-content');
      var expandedCard=card.cloneNode(true);
      expandedCard.querySelector('.hex-hero-card-open').remove();
      expandedCard.querySelectorAll('a[inert]').forEach(function(link){link.inert=false;});
      var titleIcon=expandedCard.querySelector('.hex-card-title-link .hex-link-icon i');
      if(titleIcon)titleIcon.className=window.hexIconClass('internal');
      var photos=expandedCard.querySelector('.hex-card-image.has-slideshow');
      if(photos){
        var activePhoto=photos.querySelector('img.is-active')||photos.querySelector('img');
        photos.replaceChildren(activePhoto);
        photos.classList.remove('has-slideshow');
        activePhoto.removeAttribute('aria-hidden');
      }
      content.replaceChildren(expandedCard);
      heroCardModal.setAttribute('aria-label',label||'カードの拡大表示');
      heroCardModal.addEventListener('close',function(){trigger.focus({preventScroll:true});},{once:true});
      state.vx=0;
      state.vy=0;
      heroCardModal.showModal();
    }

    function syncHeroFallbackLayout(){
      if(!activeHero||!sourceImage||!sourceImage.naturalWidth)return;
      var imageSize=getHeroSourceCanvasSize(sourceImage);
      var imageWidth=imageSize.width,imageHeight=imageSize.height;
      var width=activeHero.clientWidth,height=activeHero.clientHeight;
      if(!width||!height)return;
      heroLayerStyleCache=new WeakMap();
      var baseScale=parseFloat(getHeroLayerDrawStyle(activeHero)['--hex-hero-base-layer-scale'])||1;
      var scale=Math.max(width/imageWidth,height/imageHeight)*(isSp()?1.16:1.1);
      var originX=(width-imageWidth*scale)/2;
      var originY=(height-imageHeight*scale)/2+height*HERO_INITIAL_OFFSET_Y;
      setHeroBackgroundGradient(activeHero,originY+imageHeight*scale/2-height*HERO_MODEL_LIFT,imageHeight*scale*baseScale);
      var clip=activeHero.querySelector('.hex-hero-scene > .hex-hero-clip');
      if(clip){
        layoutHeroClipLayers(clip,imageWidth,imageHeight,originX,originY,scale);
      }
      var layers=heroLayerImages.length?heroLayerImages:[sourceImage];
      var fallbackScene=activeHero.querySelector('.hex-hero-scene');
      if(fallbackScene){
        fallbackScene.style.setProperty('--hex-hero-model-layer-count',String(layers.length));
        if(!heroPlinthLabels)heroPlinthLabels=mountHeroPlinthLabels(fallbackScene);
        if(heroPlinthLabels.length){
          var plinthRect=getHeroLayerRect(sourceImage,imageWidth,imageHeight,baseScale,height/scale);
          layoutHeroPlinthLabels(plinthRect,originX,originY,scale);
        }
        var clouds=fallbackScene.querySelectorAll(':scope > .hex-hero-cloud');
        if(clouds.length){
          var cloudFrame=document.createElement('div');
          cloudFrame.className='hex-hero-cloud-frame';
          clouds.forEach(function(cloud){cloudFrame.appendChild(cloud);});
          fallbackScene.appendChild(cloudFrame);
        }
      }
      layers.forEach(function(layer,index){
        if(!layer.naturalWidth)return;
        var rect=getHeroLayerRect(layer,imageWidth,imageHeight,baseScale,height/scale);
        if(![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite))return;
        var centerX=rect.x+rect.width/2,centerY=rect.y+rect.height/2;
        var bottomY=rect.y+rect.height;
        var crop=getHeroLayerCrop(layer);
        if(crop){
          rect.x+=rect.width*crop.x/crop.originalWidth;
          rect.y+=rect.height*crop.y/crop.originalHeight;
          rect.width*=crop.width/crop.originalWidth;rect.height*=crop.height/crop.originalHeight;
        }
        layer.style.setProperty('position','absolute','important');
        layer.style.setProperty('inset','auto','important');
        layer.style.setProperty('left',(originX+rect.x*scale)+'px','important');
        layer.style.setProperty('top',(originY+rect.y*scale)+'px','important');
        layer.style.setProperty('width',rect.width*scale+'px','important');
        layer.style.setProperty('height',rect.height*scale+'px','important');
        layer.style.setProperty('transform','none','important');
        var sway=heroTreeLayers.get(layer);
        layer.style.transformOrigin=(centerX-rect.x)*scale+'px '+(centerY-rect.y)*scale+'px';
        if(sway){
          layer.style.setProperty('--hex-tree-sway-origin',(centerX-rect.x)*scale+'px '+(bottomY-rect.y)*scale+'px');
          layer.style.setProperty('--hex-tree-sway-angle',sway.angle+'deg');
          layer.style.setProperty('--hex-tree-sway-delay',sway.delay+'ms');
        }
        layer.style.setProperty('object-fit','fill','important');
        if(!layer.matches(HERO_BACKDROP_SELECTOR)){
          layer.style.setProperty('z-index',String(index),'important');
        }
      });
    }

    function createOpeningIntroScene(){
      var live=getActiveHero();
      var plinth=live&&live.querySelector('.hex-hero-plinth-image,.hex-hero-bg img');
      if(!live||!plinth)return null;
      var root=document.createElement('div');
      root.className='hex-opening-intro-hero-scene';
      root.setAttribute('aria-hidden','true');
      Array.from(live.children).forEach(function(child){
        if(!child.matches('.hex-cloud-layer,.hex-hero-ellipse'))return;
        var copy=child.cloneNode(true);
        copy.removeAttribute('id');
        copy.style.zIndex=getComputedStyle(child).zIndex;
        copy.querySelectorAll('[id]').forEach(function(node){node.removeAttribute('id');});
        root.appendChild(copy);
      });
      var images=document.createElement('div');
      images.className='hex-opening-intro-hero-images';
      root.appendChild(images);
      var layers=[plinth,
        live.querySelector('.hex-hero-house,.hex-hero-house-layer > img'),
        live.querySelector('.hex-hero-character--family')
      ].concat(live.querySelector('.hex-hero-scene .hex-hero-cloud--top'),
        live.querySelector('.hex-hero-scene .hex-hero-garden--bottom')).filter(Boolean);
      var copies=layers.map(function(layer){
        var copy=layer.cloneNode(false);
        copy.className='hex-opening-intro-hero-image';
        copy.removeAttribute('id');copy.removeAttribute('style');
        copy.draggable=false;copy.loading='eager';
        images.appendChild(copy);
        return copy;
      });
      function sync(){
        var width=root.clientWidth||live.clientWidth;
        var height=root.clientHeight||live.clientHeight;
        if(!width||!height)return;
        var imageSize=getHeroSourceCanvasSize(plinth);
        var imageWidth=imageSize.width||3000,imageHeight=imageSize.height||1854;
        var baseScale=parseFloat(getComputedStyle(live).getPropertyValue('--hex-hero-base-layer-scale'))||1;
        var scale=Math.max(width/imageWidth,height/imageHeight)*(isSp()?1.16:1.1)*HERO_ZOOM_AUTO;
        var left=(width-imageWidth*scale)/2;
        var top=(height-imageHeight*scale)/2+height*HERO_INITIAL_OFFSET_Y*HERO_ZOOM_AUTO;
        setHeroBackgroundGradient(root,top+imageHeight*scale/2-height*HERO_MODEL_LIFT,imageHeight*scale*baseScale);
        root.style.setProperty('--hex-hero-decoration-height',height+'px');
        layers.forEach(function(layer,index){
          if(!layer.naturalWidth)return;
          var rect=getHeroLayerRect(layer,imageWidth,imageHeight,baseScale,height/scale);
          var crop=getHeroLayerCrop(layer);
          if(crop){
            rect.x+=rect.width*crop.x/crop.originalWidth;
            rect.y+=rect.height*crop.y/crop.originalHeight;
            rect.width*=crop.width/crop.originalWidth;rect.height*=crop.height/crop.originalHeight;
          }
          var copy=copies[index];
          copy.style.left=(left+rect.x*scale)+'px';copy.style.top=(top+rect.y*scale)+'px';
          copy.style.width=rect.width*scale+'px';copy.style.height=rect.height*scale+'px';
        });
        var ellipse=root.querySelector('.hex-hero-ellipse');
        if(ellipse){
          var ellipseWidth=Math.max(imageWidth*scale*baseScale,width+4);
          var ellipseHeight=imageHeight*scale*baseScale;
          ellipse.style.width=ellipseWidth+'px';ellipse.style.height=ellipseHeight+'px';
          ellipse.style.transform='translate3d('+(width-ellipseWidth)/2+'px,'+
            (top+imageHeight*scale/2-ellipseHeight*HERO_LAYOUT_ANCHOR_Y)+'px,0)';
        }
        root.querySelectorAll('.hex-cloud').forEach(function(cloud){
          var front=cloud.classList.contains('hex-cloud--in-front-of-ellipse');
          var depth=front?.32:.12;
          var follow=front?HERO_CLOUD_FRONT_VERTICAL_FOLLOW:HERO_CLOUD_BACK_VERTICAL_FOLLOW;
          var maxY=Math.max((imageHeight-height/scale)/2,0);
          cloud.style.setProperty('--hex-cloud-parallax-x','0px');
          cloud.style.setProperty('--hex-cloud-parallax-y',(maxY*(depth-follow)*scale)+'px');
        });
        var stage=root.closest('.hex-opening-intro-stage');
        if(stage){
          var liveCatch=hero.querySelector('.hex-hero-catch');
          var liveCopy=liveCatch&&liveCatch.querySelector('.hex-handoff-copy');
          var targetCopy=stage.querySelector('.hex-opening-intro-catch');
          if(liveCopy&&targetCopy)targetCopy.style.width=getComputedStyle(liveCopy).width;
          stage.style.setProperty('--hex-hero-anchor-height',liveCatch
            ?getComputedStyle(liveCatch).getPropertyValue('--hex-hero-anchor-height')||'0px':'0px');
          ['main','sub'].forEach(function(kind){
            var original=hero.querySelector('.hex-hero-catch .hex-opening-'+kind);
            var target=stage.querySelector('.hex-opening-intro-'+kind);
            if(!original||!target)return;
            var style=getComputedStyle(original);
            ['font-family','font-size','font-weight','line-height','letter-spacing','color',
              '-webkit-text-stroke-width','-webkit-text-stroke-color','-webkit-text-fill-color'].forEach(function(key){
              target.style.setProperty(key,style.getPropertyValue(key),'important');
            });
          });
        }
      }
      root._hexSyncStaticHero=sync;
      layers.forEach(function(layer){layer.addEventListener('load',sync,{once:true});});
      if(window.ResizeObserver){
        var observer=new ResizeObserver(function(){
          if(!root.isConnected){observer.disconnect();return;}
          sync();
        });
        observer.observe(root);
      }
      window.requestAnimationFrame(sync);
      return root;
    }

    function getHeroLayerPopScale(layer){
      if(!heroLayerPop.active||layer.matches(HERO_LAYER_STATIC_SELECTOR))return 1;
      var index=heroLayerPopOrder.get(layer);
      if(index===undefined)return 1;
      var progress=clamp((heroLayerPop.elapsed-heroLayerPopStart(index))/heroLayerPopDuration(index),0,1);
      if(progress<=0)return 0;
      if(progress>=1)return 1;
      var peak=.46666667;
      return progress<peak
        ?1.10*(1-Math.pow(1-progress/peak,3))
        :1.10-.10*(1-Math.pow(1-(progress-peak)/(1-peak),3));
    }

    function updateHeroLayerTransforms(){
      heroLayerMeshes.forEach(function(entry,layer){
        var scale=getHeroLayerPopScale(layer);
        entry.pivot.visible=entry.valid&&scale>0;
        entry.pivot.scale.set(scale,scale,1);
      });
      if(activeHero&&activeHero.classList.contains("is-v2-fallback")){
        heroLayerImages.forEach(function(layer){
          layer.style.scale=getHeroLayerPopScale(layer);
        });
      }
      if(bottomIllustrations){
        bottomIllustrations.classList.toggle('is-layer-pop-complete',!heroLayerPop.active);
      }
      heroLayerPreviewCache=null;
      heroRenderDirty=true;
    }

    function updateHeroTreeSway(now){
      var visible=catchElement?hero.classList.contains('is-clip-revealed'):!heroLayerPop.active;
      if(visible&&heroTreeSwayPausedAt!==null)return;
      if(!visible&&heroTreeSwayStart===null)return;
      if(visible&&heroTreeSwayStart===null)heroTreeSwayStart=now;
      var elapsed=visible?now-heroTreeSwayStart:0;
      if(!visible)heroTreeSwayStart=null;
      heroTreeLayers.forEach(function(sway,layer){
        var entry=heroLayerMeshes.get(layer);
        if(!entry?.swayPivot)return;
        var time=elapsed-sway.delay;
        var phase=time<0?1:(time%6000)/900;
        var swing=phase<.55?Math.sin(Math.PI*phase/.55)
          :phase<1?-.28*Math.sin(Math.PI*(phase-.55)/.45):0;
        var angle=swing?(-sway.angle*Math.PI/180)*swing:0;
        if(entry.swayPivot.rotation.z===angle)return;
        entry.swayPivot.rotation.z=angle;
        heroRenderDirty=true;
      });
    }

    function disposeHeroLayerMesh(entry){
      if(scene)scene.remove(entry.pivot);
      entry.mesh.geometry.dispose();
      (entry.frameMaps||[entry.baseMap]).forEach(function(map){map.dispose();});
      entry.mesh.material.dispose();
    }

    function createHeroLayerTexture(image,THREE){
      var pixels=document.createElement('canvas');
      pixels.width=image.naturalWidth;pixels.height=image.naturalHeight;
      var context=pixels.getContext('2d',{alpha:true});
      if(!context)throw new Error('Hero layer canvas unavailable');
      context.drawImage(image,0,0);
      var map=new THREE.CanvasTexture(pixels);
      map.colorSpace=THREE.SRGBColorSpace;
      map.generateMipmaps=false;
      map.minFilter=THREE.LinearFilter;
      map.needsUpdate=true;
      return map;
    }

    function updateTextureSource(image){
      if(!image||!image.naturalWidth||!scene||!renderer||!window.THREE)return false;
      var THREE=window.THREE;
      var imageSize=getHeroSourceCanvasSize(image);
      var imageWidth=imageSize.width,imageHeight=imageSize.height;
      var baseScale=parseFloat(getHeroLayerDrawStyle(activeHero)['--hex-hero-base-layer-scale']);
      if(!Number.isFinite(baseScale)||baseScale<=0)baseScale=1;
      heroCharacterBounds=[];
      heroCharacterHitRect=null;
      heroLayerMeshes.forEach(function(entry,layer){
        if(heroLayerImages.indexOf(layer)<0){disposeHeroLayerMesh(entry);heroLayerMeshes.delete(layer);}
      });
      heroLayerImages.forEach(function(layer,index){
        if(!layer.complete||!layer.naturalWidth)return;
        if(layer.matches(HERO_BACKDROP_SELECTOR))return;
        var rect=getHeroLayerRect(layer,imageWidth,imageHeight,baseScale);
        var entry=heroLayerMeshes.get(layer);
        var key=(layer.currentSrc||layer.src)+'|'+layer.naturalWidth+'x'+layer.naturalHeight;
        if(entry&&entry.key!==key){disposeHeroLayerMesh(entry);heroLayerMeshes.delete(layer);entry=null;}
        if(!entry){
          // Rasterize once before upload. This avoids relying on a hidden DOM image's
          // browser/GPU decode surface while keeping all animation work on the GPU.
          var map=createHeroLayerTexture(layer,THREE);
          var mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
            map:map,transparent:true,depthTest:false,depthWrite:false
          }));
          var pivot=new THREE.Group();
          var swayPivot=heroTreeLayers.has(layer)?new THREE.Group():null;
          if(swayPivot)pivot.add(swayPivot);
          (swayPivot||pivot).add(mesh);
          scene.add(pivot);
          entry={key:key,mesh:mesh,pivot:pivot,swayPivot:swayPivot,valid:false,baseMap:map};
          heroLayerMeshes.set(layer,entry);
          // Decode/upload once before the intro; never upload textures on animation frames.
          renderer.initTexture(map);
          var animation=heroCharacterFrames.get(layer);
          if(animation&&animation.images){
            prepareHeroCharacterFrameMaps(entry,animation.images);
            animation.index=0;
          }
        }
        entry.valid=[rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)&&rect.width>0&&rect.height>0;
        if(!entry.valid)return;
        var crop=getHeroLayerCrop(layer);
        var x=rect.x,y=rect.y,width=rect.width,height=rect.height;
        if(crop){
          x+=rect.width*crop.x/crop.originalWidth;
          y+=rect.height*crop.y/crop.originalHeight;
          width*=crop.width/crop.originalWidth;
          height*=crop.height/crop.originalHeight;
        }
        // Keep the old full-canvas pop pivot, even though the texture itself is trimmed.
        entry.pivot.position.set(rect.x+rect.width/2-imageWidth/2,imageHeight/2-rect.y-rect.height/2,0);
        entry.mesh.position.set(x+width/2-rect.x-rect.width/2,rect.y+rect.height/2-y-height/2,0);
        if(entry.swayPivot){
          entry.swayPivot.position.y=-rect.height/2;
          entry.mesh.position.y+=rect.height/2;
        }
        entry.mesh.scale.set(width,height,1);
        entry.mesh.renderOrder=index+1;
        if(layer.classList.contains('hex-hero-character')){
          heroCharacterBounds.push({layer:layer,x:rect.x,y:rect.y,width:rect.width,height:rect.height,
            kind:['supervisor','block','sakan','pruning','aluminum','family'].find(function(name){
              return layer.classList.contains('hex-hero-character--'+name);
            })});
          pointerHitsCharacter(layer,0,0);
        }
      });
      heroLayerVersion+=1;
      updateHeroLayerTransforms();
      return heroLayerMeshes.size>0;
    }

    // Canvas compositing is retained only for an explicitly requested preview/snapshot.
    function renderHeroCompositePreview(image){
      if(!image||!image.naturalWidth||!image.naturalHeight||!window.THREE)return false;
      var imageSize=getHeroSourceCanvasSize(image);
      var naturalWidth=imageSize.width,naturalHeight=imageSize.height;
      // Keep dimensions stable after CanvasTexture allocation; shrinking the source
      // can upload into only the lower-left portion of the existing GPU texture.
      var maxTextureSize=4096;
      var scale;
      var context;
      var baseLayerScale;

      scale=Math.min(1,maxTextureSize/Math.max(naturalWidth,naturalHeight));
      if(!textureCanvas){textureCanvas=document.createElement("canvas");}
      var canvasWidth=Math.max(1,Math.round(naturalWidth*scale));
      var canvasHeight=Math.max(1,Math.round(naturalHeight*scale));
      if(textureCanvas.width!==canvasWidth)textureCanvas.width=canvasWidth;
      if(textureCanvas.height!==canvasHeight)textureCanvas.height=canvasHeight;
      context=textureCanvas.getContext("2d",{alpha:true});
      if(!context){return false;}
      baseLayerScale=parseFloat(getHeroLayerDrawStyle(activeHero)["--hex-hero-base-layer-scale"]);
      if(!Number.isFinite(baseLayerScale)||baseLayerScale<=0){baseLayerScale=1;}
      context.clearRect(0,0,textureCanvas.width,textureCanvas.height);
      // Draw the backdrop behind the plinth and other model layers.
      heroLayerImages.forEach(function(layer,index){
        if(!layer.complete||!layer.naturalWidth){return;}
        var rect=getHeroLayerRect(layer,naturalWidth,naturalHeight,baseLayerScale);
        if(![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)||
          rect.width<=0||rect.height<=0)return;
        drawHeroLayer(context,layer,rect.x*scale,rect.y*scale,
          rect.width*scale,rect.height*scale,index);
      });
      heroLayerVersion+=1;
      heroLayerPreviewCache=null;

      return true;
    }

    function hasVisibleRender(){
      var gl;
      var canvas;
      var pixel=new Uint8Array(4);
      var points=[.12,.3,.5,.7,.88];
      var x;
      var y;
      var xi;
      var yi;

      if(!renderer){return false;}
      try{
        gl=renderer.getContext();
        canvas=renderer.domElement;
        if(gl.isContextLost()){return false;}
        for(yi=0;yi<points.length;yi+=1){
          for(xi=0;xi<points.length;xi+=1){
            x=Math.min(canvas.width-1,Math.max(0,Math.round(canvas.width*points[xi])));
            y=Math.min(canvas.height-1,Math.max(0,Math.round(canvas.height*points[yi])));
            gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            if(pixel[0]>8||pixel[1]>8||pixel[2]>8){return true;}
          }
        }
      }catch(error){
        return false;
      }
      return false;
    }

    function destroyThree(){
      cancelCharacterFocus();
      heroHoveredCharacter=null;
      heroCharacterHoverPops.clear();
      heroCharacterBounds=[];
      heroCharacterHitRect=null;
      window.cancelAnimationFrame(heroTextureUpdateFrame);
      heroTextureUpdateFrame=0;
      mouseTap.pointerId=null;
      window.cancelAnimationFrame(renderFrameId);
      renderFrameId=0;
      heroDevStyleSignature=null;
      heroDevStyleCheckedAt=0;
      if(webglStage){
        webglStage.removeEventListener("pointerdown",onPointerDown);
        webglStage.removeEventListener("pointermove",onPointerMove);
          webglStage.removeEventListener("pointerup",endPointer);
        webglStage.removeEventListener("pointercancel",endPointer);
        webglStage.removeEventListener("lostpointercapture",endPointer);
      }
      if(activeHero){activeHero.classList.remove("is-v2-active");}
      heroLayerMeshes.forEach(disposeHeroLayerMesh);
      heroLayerMeshes.clear();
      heroCharacterFrameStep=0;
      heroCharacterFrames.forEach(function(animation,layer){
        if(animation.index){layer.style.removeProperty('content');}
        animation.index=0;
      });
      if(renderer){renderer.dispose();}
      if(heroClipCards&&heroClipStage&&heroClipStage.contains(heroClipCards)){
        activeHero.querySelector('.hex-hero-scene > .hex-hero-clip').before(heroClipCards);
      }
      if(webglStage&&webglStage.parentNode){webglStage.remove();}
      webglStage=null;
      heroBackdropStage=null;
      heroClipStage=null;
      heroPlinthLabels?.forEach(function(label){label.remove();});
      heroPlinthLabels=null;
      renderer=null;
      scene=null;
      camera=null;
      textureCanvas=null;
      heroLayerPreviewCache=null;
    }

    function collectHeroLayers(){
      heroLayerImages=Array.from(activeHero.querySelectorAll(
        ".hex-hero-house-layer img,.hex-hero-exterior-layer img,"+
        ".hex-hero-characters .hex-hero-character,"+
        ".hex-hero-scene > .hex-hero-layer,"+
        ".hex-hero-scene > .hex-hero-sprite,"+
        ".hex-hero-scene > .hex-hero-character"
      ));
      // Keep the backdrop behind the plinth, which still defines the source canvas.
      heroLayerImages=heroLayerImages.filter(function(layer){return layer!==sourceImage;});
      if(sourceImage)heroLayerImages.unshift(sourceImage);
      heroLayerImages=Array.from(activeHero.querySelectorAll(HERO_BACKDROP_SOURCE_SELECTOR)).concat(heroLayerImages);
      heroTreeLayers.clear();
      HERO_TREE_SWAY.forEach(function([selector,angle,delay]){
        var tree=heroLayerImages.find(function(layer){return layer.matches(selector);});
        if(tree)heroTreeLayers.set(tree,{angle:angle,delay:delay});
      });
      heroLayerImages.forEach(loadHeroCharacterFrames);
      // Assign pop timing separately; never sort the compositing array.
      heroLayerPopOrder.clear();
      heroLayerPopGroupCount=0;
      HERO_LAYER_POP_SELECTORS.forEach(function(selector){
        var matched=false;
        heroLayerImages.forEach(function(layer){
          if(!heroLayerPopOrder.has(layer)&&layer.matches(selector)){
            heroLayerPopOrder.set(layer,heroLayerPopGroupCount);
            matched=true;
          }
        });
        if(matched)heroLayerPopGroupCount+=1;
      });
      heroLayerImages.forEach(function(layer){
        if(!heroLayerPopOrder.has(layer)&&!layer.matches(HERO_LAYER_STATIC_SELECTOR)){
          heroLayerPopOrder.set(layer,heroLayerPopGroupCount);
          heroLayerPopGroupCount+=1;
        }
      });
    }

    function createFallback(error){
      heroIntroCameraLocked=false;
      destroyThree();
      activeHero=getActiveHero();
      if(activeHero){activeHero.classList.add("is-v2-fallback");}
      placeHeroClipLayers();
      if(activeHero&&!sourceImage){
        sourceImage=activeHero.querySelector('.hex-hero-plinth-image,.hex-hero-bg img');
      }
      if(activeHero&&!heroLayerImages.length){
        collectHeroLayers();
        heroLayerImages.forEach(function(layer){
          layer.addEventListener("load",syncHeroFallbackLayout,{once:true});
        });
        heroLayerPop.active=!reduced;
      }
      if(heroLayerPop.started!==null)finishHeroLayerPop();
      updateHeroLayerTransforms();
      if(error&&error.message){
        hero.dataset.hexWebglError=error.message;
        console.warn('HEX hero WebGL fallback:',error);
      }
      syncHeroFallbackLayout();
      hero.classList.add("is-v2-ready","is-v2-fallback");
      ready=true;
      queueHeroCharacterFrame();
      interactionLocked=false;
      revealCatch(false);
      setHeroPageLock(true);
      updateWelcomeButton();
      if(autoZoomPending&&heroLayerPop.active)scheduleAutoZoom(autoZoomPendingDelay);
    }

    function buildThree(THREE){
      activeHero=getActiveHero();
      sourceImage=activeHero&&(activeHero.querySelector(".hex-hero-plinth-image")||
        activeHero.querySelector(".hex-hero-bg img"));
      if(!activeHero||!sourceImage){createFallback();return;}
      collectHeroLayers();
      /* 同時に届いた画像は、次の描画フレームで一度だけ合成する。 */
      function queueLayerTextureUpdate(){
        if(heroTextureUpdateFrame||!scene||!renderer||!sourceImage||!sourceImage.naturalWidth)return;
        heroTextureUpdateFrame=window.requestAnimationFrame(function(){
          heroTextureUpdateFrame=0;
          if(scene&&renderer&&sourceImage&&sourceImage.naturalWidth){
            updateTextureSource(sourceImage);
          }
        });
      }
      heroLayerImages.forEach(function(layer){
        layer.addEventListener("load",function(){
          characterAlphaPixels.delete(layer);
          syncHeroCroppedLayerLayout();
          queueLayerTextureUpdate();
        });
      });

      function complete(){
        // Decode every layer before starting the intro, rather than on its first pop.
        Promise.all(heroLayerImages.map(function(layer){
          return typeof layer.decode==="function"
            ?layer.decode().catch(function(){})
            :Promise.resolve();
        })).then(completeDecoded);
      }

      function completeDecoded(){
        try{
          syncHeroCroppedLayerLayout();
          webglStage=document.createElement("div");
          webglStage.className="hex-webgl-stage";
          renderer=new THREE.WebGLRenderer({
            alpha:true,
            antialias:true,
            // Handoff capture renders and copies synchronously; retaining the
            // drawing buffer between frames is unnecessary.
            preserveDrawingBuffer:false,
            powerPreference:"high-performance"
          });
          if(renderer.getContext().isContextLost()){
            throw new Error("WebGL context unavailable");
          }
          renderer.setClearColor(0xffffff,0);
          renderer.outputColorSpace=THREE.SRGBColorSpace;
          var modelStage=document.createElement("div");
          modelStage.className="hex-hero-model-stage";
          createHeroBackdropStage(modelStage);
          renderer.domElement.setAttribute("aria-label","全方位に探索できるヒーロー画像");
          modelStage.appendChild(renderer.domElement);
          heroPlinthLabels=mountHeroPlinthLabels(modelStage);
          webglStage.appendChild(modelStage);
          activeHero.insertBefore(webglStage,activeHero.firstChild);

          scene=new THREE.Scene();
          camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);
          camera.position.z=1;
          // The first rendered frame contains the plinth, family and house.
          heroLayerPop.active=!reduced;
          heroLayerPop.started=null;
          heroLayerPop.elapsed=0;
          if(!updateTextureSource(sourceImage)){
            throw new Error("Hero texture could not be prepared");
          }

          webglStage.addEventListener("pointerdown",onPointerDown);
          webglStage.addEventListener("pointermove",onPointerMove);
          webglStage.addEventListener("pointerup",endPointer);
          webglStage.addEventListener("pointercancel",endPointer);
          webglStage.addEventListener("lostpointercapture",endPointer);
          resizeRenderer();
          if(!renderer){return;}
          if(!hasVisibleRender()){
            throw new Error("Hero texture rendered as an empty frame");
          }
          activeHero.classList.add("is-v2-active");
          ready=true;
          queueHeroCharacterFrame();
          hero.classList.add("is-v2-ready");
          setHeroPageLock(true);
          updateWelcomeButton();
          document.dispatchEvent(new Event("hex:hero-layout-updated"));
          revealCatch(false);
          renderLoop();
          if(autoZoomPending){scheduleAutoZoom(autoZoomPendingDelay);}
        }catch(error){
          createFallback(error);
        }
      }

      if(sourceImage.complete&&sourceImage.naturalWidth){complete();}
      else{
        sourceImage.addEventListener("load",complete,{once:true});
        sourceImage.addEventListener("error",createFallback,{once:true});
      }
    }

    createWelcomeStage();
    createWelcomeButton();
    function scrollToWelcomeComplete(){
      if(isSp()){
        /* SPの2番目のドットは丸が自然配置に切り替わった位置へ戻す。 */
        window.cancelAnimationFrame(welcomeBodyFrame);
        welcomeBodyFrame=0;
        welcomeBodyProgress=1;
        welcomeBodyTarget=1;
        welcomeBodyCompleted=true;
        welcomeBodyForced=true;
        renderWelcomeBody(1);
        var circleTop=spCircleReleaseScrollY===null
          ?documentTop(welcomeWrap)
          :spCircleReleaseScrollY+1;
        if(Math.abs(window.pageYOffset-circleTop)<2){return;}
        if(window.hexMotion&&typeof window.hexMotion.scrollTo==="function"){
          window.hexMotion.scrollTo(circleTop,{force:true});
        }else{
          window.scrollTo({top:circleTop,behavior:reduced?"auto":"smooth"});
        }
        return;
      }
      var target=getWelcomeCompleteTop();
      if(window.hexMotion&&typeof window.hexMotion.scrollTo==="function"){
        window.hexMotion.scrollTo(target,{duration:1.05,force:true});
      }else{
        window.scrollTo({top:target,behavior:reduced?"auto":"smooth"});
      }
    }

    window.hexHero={
      mountClipCards:function(grid){
        activeHero=activeHero||getActiveHero();
        if(heroClipCards||!activeHero||!activeHero.querySelector('.hex-hero-scene > .hex-hero-clip')){
          return false;
        }
        heroClipCards=grid;
        setupHeroCardModal(grid);
        placeHeroClipLayers();
        if(activeHero.classList.contains('is-v2-fallback'))syncHeroFallbackLayout();
        return true;
      },
      get:function(){return hero;},
      getActive:getActiveHero,
      createOpeningIntroScene:createOpeningIntroScene,
      prepareOpeningHandoff:function(){
        cancelAutoZoom(false);
        if(!reduced)prepareHeroLayerPop();
        state.x=0;state.y=0;state.vx=0;state.vy=0;
        state.zoom=HERO_ZOOM_INTRO_START;
        interactionLocked=true;
        return this.prepareDisplay();
      },
      prepareCatchPosition:function(){
        // The title starts on the static scene, before the image animation.
        if(!ready)return false;
        syncHeroCatchAnchorHeight();
        return true;
      },
      openWelcome:function(){
        if(!ready||characterFocus.maskVisible||welcomeActive||
          !hero.classList.contains('is-subtitle-started')||
          document.documentElement.classList.contains('hex-opening-lock'))return;
        beginWelcome(true);
      },
      returnToHero:function(){
        cancelWelcomeAuto();
        stopSpCircleScroll();
        welcomeDotPending=false;
        window.clearTimeout(welcomeDotTimer);welcomeDotTimer=0;
        welcomeBodyForced=false;
        if(window.hexOverlapAnchor&&window.hexOverlapAnchor.cancelSnap){
          window.hexOverlapAnchor.cancelSnap();
        }
        /* 上方向スクロールと同じ経路で丸を拡大し、resetHeroへ戻す。 */
        if(welcomeActive&&snapshot&&welcomeWrap&&
          window.pageYOffset<=documentTop(welcomeWrap)){
          startWelcomeReverseSnap();
          return;
        }
        var target=Math.max(0,documentTop(hero));
        if(window.hexMotion&&typeof window.hexMotion.scrollTo==='function'){
          window.hexMotion.scrollTo(target,{duration:1.05,force:true});
        }else{
          window.scrollTo({top:target,behavior:reduced?'instant':'smooth'});
        }
      },
      leaveForAnchor:function(){
        cancelWelcomeAuto();
        stopSpCircleScroll();
        stopWelcomeReverseSnap();
        stopWelcomeCircleMotion();
        cancelAutoZoom(true);
        heroAnchorDeparted=true;
        setHeroPageLock(false);
        document.dispatchEvent(new Event('hex:hero-departed'));
        updateWelcomeButton();
        if(!welcomeActive)return beginWelcome(false,true);
      },
      /* 初回表示前に、現在の寸法で一度描画まで完了させる。 */
      prepareDisplay:function(){
        if(!ready){return false;}
        if(hero.classList.contains('is-v2-fallback')){
          var image=getActiveHero()&&getActiveHero().querySelector('.hex-hero-bg img');
          return !image||image.complete;
        }
        if(!renderer||!camera||!sourceImage||!sourceImage.naturalWidth){return false;}
        try{
          resizeRenderer();
          if(!renderer){return hero.classList.contains('is-v2-fallback');}
          renderer.render(scene,camera);
          if(hasVisibleRender()){return true;}
        }catch(error){}
        createFallback();
        return true;
      },
      isCharacterAt:isHeroCharacterAt,
      getCompositePreview:function(){
        if(!sourceImage||!heroLayerMeshes.size){return null;}
        if(!heroLayerPreviewCache){
          try{
            if(!renderHeroCompositePreview(sourceImage))return null;
            heroLayerPreviewCache={
              version:heroLayerVersion,
              src:textureCanvas.toDataURL("image/png")
            };
          }catch(error){return null;}
        }
        return heroLayerPreviewCache;
      },
      refreshLayers:function(){
        return !!(sourceImage&&sourceImage.naturalWidth&&
          updateTextureSource(sourceImage));
      },
      releaseWelcomeBodyHold:function(){
        if(!isSp()||!welcomeActive||welcomeBodyCompleted){return;}
        window.cancelAnimationFrame(welcomeBodyFrame);
        welcomeBodyFrame=0;
        welcomeBodyProgress=1;
        welcomeBodyTarget=1;
        welcomeBodyCompleted=true;
        welcomeBodyForced=true;
        renderWelcomeBody(1);
      },
      cancelWelcomeDotNavigation:function(){
        welcomeDotPending=false;
        window.clearTimeout(welcomeDotTimer);
        welcomeDotTimer=0;
      },
      scrollToWelcomeComplete:function(){
        window.clearTimeout(welcomeDotTimer);
        welcomeDotTimer=0;
        if(!welcomeActive){
          /* 丸が完成するまでを先に通過し、見出しの後で本文へ進む。 */
          welcomeDotPending=true;
          beginWelcome();
        }else if(window.pageYOffset<documentTop(welcomeWrap)-1){
          welcomeDotPending=true;
          var circleEnd=Math.max(documentTop(welcomeWrap),0);
          if(window.hexMotion&&typeof window.hexMotion.scrollTo==="function"){
            startWelcomeCircleMotion(circleEnd);
            window.hexMotion.scrollTo(circleEnd,{
              duration:getWelcomeMoveCircleDuration()/1000,easing:welcomeMoveScrollProgress,force:true
            });
          }else{
            window.scrollTo({top:circleEnd,behavior:reduced?"auto":"smooth"});
          }
        }else{
          scrollToWelcomeComplete();
        }
      },
      show:function(){
        hero.classList.add("is-ready");
        setHeroPageLock(true);
        window.setTimeout(function(){
          if(
            !document.documentElement.classList.contains("hex-opening-lock")&&
            !hero.classList.contains("is-intro-complete")&&
            !document.querySelector(".hex-opening.is-curtain-sequence")
          ){
            scheduleAutoZoom(0);
          }
        },600);
      },
      handleWheel:onWheel,
      reset:function(options){
        var forOpening=!!(options&&options.forOpening);
        resetHero(!forOpening);
        if(forOpening){this.prepareDisplay();}
      },
      restoreCompleted:function(){
        resetHero(false,true);
      }
    };

    window.addEventListener("scroll",onWelcomeScroll,{passive:true,capture:true});
    function restoreSpHistoryBody(){
      welcomeActive=true;
      stopWelcomeReverseSnap();
      stopSpCircleScroll();
      cancelWelcomeAuto();
      autoZoomPending=false;
      cancelAutoZoom(true);
      welcomeDotPending=false;
      window.clearTimeout(welcomeDotTimer);welcomeDotTimer=0;
      window.cancelAnimationFrame(welcomeBodyFrame);welcomeBodyFrame=0;
      activePointers.clear();pinch.active=false;dragging=false;
      if(webglStage)webglStage.classList.remove('is-dragging','is-pinching');
      if(welcomeWrap)welcomeWrap.classList.add('is-v2-active');
      setHeroPageLock(false);
      /* 共有ドットとキャッチのタイマーも、既存の離脱処理で停止する。 */
      document.dispatchEvent(new Event('hex:hero-departed'));
      lastScrollY=window.pageYOffset;
    }
    window.addEventListener('pagehide',function(){
      if(!isSp())return;
      spHistoryBody=welcomeActive||window.pageYOffset>documentTop(hero)+2;
      if(!spHistoryBody)return;
      spHistoryRestoring=true;
      restoreSpHistoryBody();
    });
    window.addEventListener('pageshow',function(event){
      if(!event.persisted)return;
      if(!isSp()){spHistoryBody=false;spHistoryRestoring=false;return;}
      if(!spHistoryBody&&window.pageYOffset<=documentTop(hero)+2)return;
      spHistoryRestoring=true;
      restoreSpHistoryBody();
      /* 復元直後のresize・scrollを通過してから通常の位置同期へ戻す。 */
      requestAnimationFrame(function(){requestAnimationFrame(function(){
        restoreSpHistoryBody();
        spHistoryBody=false;spHistoryRestoring=false;
        queueScrollEffects();
      });});
    });
    window.addEventListener("touchmove",onWelcomeTouchMove,{passive:false,capture:true});
    window.addEventListener("wheel",onWelcomeWheel,{passive:false,capture:true});
    window.addEventListener("keydown",onWelcomeKeyDown,{capture:true});
    window.addEventListener("wheel",onWheel,{passive:false,capture:true});
    document.addEventListener('hex:welcome-nav-resize',function(){
      if(welcomeStage){
        welcomeStageTop=null;
        welcomeStageScreenTop=null;
        welcomeStageExitTop=null;
      }
      queueResize();
      queueScrollEffects();
    });
    window.addEventListener("hex:viewport-resize",queueResize);
    window.addEventListener("orientationchange",queueResize);
    document.addEventListener("hex:hero-display-ready",function(){
      if(autoZoomPending){scheduleAutoZoom(autoZoomPendingDelay);}
    });
    document.addEventListener("hex:hero-intro-complete",function(){
      heroIntroCameraLocked=false;
      if(!autoZooming&&!welcomeActive){interactionLocked=false;}
      updateWelcomeButton();
    });
    document.addEventListener("hex:opening-finished",function(){
      hero.classList.add("is-ready");
      setHeroPageLock(true);
      revealCatch(false);
      queueResize();
      updateWelcomeButton();
      scheduleAutoZoom(0);
    });

    loadThree().then(buildThree).catch(createFallback);
  });
})();

/* =======================================
   スマホ共通ボタン：タップ後の遷移待ち演出
======================================= */
(function(){
  'use strict';

  var activeButton=null;
  var resetTimer=0;

  function isSmartphone(){
    return window.matchMedia(
      '(max-width:768px)'
    ).matches;
  }

  function getButton(target){
    if(!target||!target.closest){
      return null;
    }

    return target.closest(
      '.hex-button-wrap > .hex-btn-main,'+
      '.hex-banner-button > .hex-btn-main,'+
      '#form_lp_form_button,'+
      '#gc_auto_frame_lp_form_dialog '+
      '.gc_auto_frame_lp_form_box_button_round'
    );
  }

  function clearTapState(){
    window.clearTimeout(resetTimer);
    resetTimer=0;

    if(activeButton){
      activeButton.classList.remove('is-tap-active');
      activeButton=null;
    }
  }

  function activate(button,resetDelay){
    if(activeButton&&activeButton!==button){
      activeButton.classList.remove('is-tap-active');
    }

    window.clearTimeout(resetTimer);
    activeButton=button;
    button.classList.add('is-tap-active');

    if(resetDelay){
      resetTimer=window.setTimeout(
        clearTapState,
        resetDelay
      );
    }
  }

  document.addEventListener(
    'pointerdown',
    function(event){
      var button;

      if(!isSmartphone()){
        return;
      }

      button=getButton(event.target);

      if(button){
        /* スクロール開始時はpointercancelで解除される */
        activate(button,1800);
      }
    },
    {passive:true}
  );

  document.addEventListener(
    'pointercancel',
    clearTapState,
    {passive:true}
  );

  document.addEventListener('click',function(event){
    var button;
    var href;
    var target;
    var isTemporary;
    var isDialogSubmit;

    if(!isSmartphone()){
      return;
    }

    button=getButton(event.target);

    if(!button){
      return;
    }

    href=(button.getAttribute('href')||'').trim();
    target=(button.getAttribute('target')||'').toLowerCase();
    isDialogSubmit=!!button.closest(
      '.hex-form-button-motion-wrap.is-dialog-submit'
    );
    isTemporary=
      !href||
      href==='#'||
      href.indexOf('#')===0||
      href.indexOf('javascript:')===0||
      href.indexOf('mailto:')===0||
      href.indexOf('tel:')===0||
      target==='_blank'||
      button.hasAttribute('download');

    /* 確認画面の送信だけはページ遷移まで状態を維持する。 */
    if(isDialogSubmit){
      isTemporary=false;
    }

    /* 通常遷移は表示を維持。遷移しない操作だけ短時間で戻す。 */
    activate(button,isTemporary?700:10000);
  });

  window.addEventListener('pageshow',clearTapState);
})();

/* =======================================
   アクション見出しアコーディオン
======================================= */
(function(){

  var accordionObserver = null;

  function findButtonGridRange(startBlock,nextBlock){
    var content=[];
    for(var block=nextBlock(startBlock);block;block=nextBlock(block)){
      if(block.matches('.hex-button-grid-start')||block.querySelector('.hex-button-grid-start')){
        break;
      }
      if(block.matches('.hex-button-grid-end')||block.querySelector('.hex-button-grid-end')){
        return {start:startBlock,end:block,content:content};
      }
      content.push(block);
    }
    return null;
  }

  function buildButtonGrid(start){
    var range=findButtonGridRange(start,function(block){return block.nextElementSibling;});
    var startBlock=window.hexBaseBlock(start);
    if(!range&&startBlock!==start){
      range=findButtonGridRange(startBlock,window.hexNextBlock);
    }
    if(!range||!range.content.length)return;

    var grid=document.createElement('div');
    grid.className='hex-button-grid';
    range.start.before(grid);
    range.content.forEach(function(block){grid.appendChild(block);});
    range.start.remove();
    range.end.remove();

    grid.querySelectorAll('.hex-button-columns').forEach(function(columns){
      var view=columns.querySelector('.hex-button-view[data-col]');
      var count=view&&view.dataset.col;
      if(/^[1-6]$/.test(count)){
        columns.style.setProperty('--hex-button-grid-columns',count);
      }
    });
    grid.querySelectorAll('.hex-button-view').forEach(hexRenderButtonView);
  }

  function setupAccordion(action,index,actions){

    /* 設定済みなら何もしない */
    if(action.dataset.hexAccordionReady === 'true'){
      return;
    }

    var trigger = action.querySelector('a');

    if(!trigger){
      return;
    }

    var grids = Array.from(
      document.querySelectorAll(
        '.hex-card-grid, .hex-image-grid, .hex-button-grid, .hex-button-grid-start'
      )
    );

    /*
     * actionより後にある
     * 最初のhex-card-gridを取得
     */
    var grid = grids.find(function(candidate){

      return Boolean(
        action.compareDocumentPosition(candidate) &
        Node.DOCUMENT_POSITION_FOLLOWING
      );

    });

    /*
     * CMSがまだgridを生成していない場合は
     * MutationObserverによる次回処理を待つ
     */
    if(!grid||grid.classList.contains('hex-button-grid-start')){
      return;
    }

    var isButtonGrid=grid.classList.contains('hex-button-grid');
    var nextAction=actions[index+1];
    if(isButtonGrid&&nextAction&&(
      nextAction.compareDocumentPosition(grid)&Node.DOCUMENT_POSITION_FOLLOWING
    ))return;

    grid.classList.remove('hex-action-grid-debug');
    grid.classList.add('hex-action-grid');
    if(isButtonGrid)grid.inert=true;

    /* カードグリッドのmax-widthを見出しへ渡す */
    function syncActionMaxWidth(){

      var gridStyle = window.getComputedStyle(grid);
      var gridMaxWidth = gridStyle.maxWidth;

      /*
      * max-widthが指定されていない場合は
      * 実際に表示されている幅を使用
      */
      if(
        !gridMaxWidth ||
        gridMaxWidth === 'none'
      ){

        gridMaxWidth =
          grid.getBoundingClientRect().width + 'px';

      }

      action.style.setProperty(
        '--hex-action-grid-max-width',
        gridMaxWidth
      );

    }

    syncActionMaxWidth();

    window.addEventListener(
      'resize',
      syncActionMaxWidth
    );

    action.dataset.hexAccordionReady = 'true';

    trigger.setAttribute('role', 'button');
    trigger.setAttribute('aria-expanded', 'false');

    trigger.addEventListener('click', function(event){
      event.preventDefault();

      var isOpen =
        grid.classList.contains('is-open');

      if(isOpen){

        grid.style.maxHeight =
          grid.scrollHeight + 'px';

        requestAnimationFrame(function(){

          grid.style.maxHeight = '0px';

          grid.classList.remove('is-open');
          action.classList.remove('is-open');
          if(isButtonGrid)grid.inert=true;

          trigger.setAttribute(
            'aria-expanded',
            'false'
          );

        });

      }else{

        grid.classList.add('is-open');
        action.classList.add('is-open');
        if(isButtonGrid)grid.inert=false;

        grid.style.maxHeight =
          grid.scrollHeight + 'px';

        trigger.setAttribute(
          'aria-expanded',
          'true'
        );

        /*
         * 閉じている間はフェード対象にしない。
         * 展開後の寸法が確定してから、このグリッドだけを収集する。
         */
        requestAnimationFrame(function(){
          requestAnimationFrame(function(){
            if(typeof window.hexRefreshMotion==='function'){
              window.hexRefreshMotion(grid);
            }
          });
        });

      }

    });

    /* 画像読み込み後の高さ調整 */
    grid.querySelectorAll('img').forEach(function(image){

      image.addEventListener('load', function(){

        if(grid.classList.contains('is-open')){

          grid.style.maxHeight =
            grid.scrollHeight + 'px';

        }

      });

    });

  }

  function initializeAccordions(){

    document.querySelectorAll('.hex-button-grid-start').forEach(buildButtonGrid);
    document
      .querySelectorAll(
        '.hex-section-action.action-on'
      )
      .forEach(setupAccordion);

  }

  function startAccordion(){

    initializeAccordions();

    /* CMSによる後からのHTML生成・置換を監視 */
    if(!accordionObserver){

      accordionObserver =
        new MutationObserver(function(){

          initializeAccordions();

        });

      accordionObserver.observe(
        document.body,
        {
          childList:true,
          subtree:true
        }
      );

    }

  }

  if(document.readyState === 'loading'){

    document.addEventListener(
      'DOMContentLoaded',
      startAccordion
    );

  }else{

    startAccordion();

  }

  /* 画面幅変更時に展開高さを再計算 */
  window.addEventListener('hex:viewport-resize', function(){

    document
      .querySelectorAll('.hex-action-grid.is-open')
      .forEach(function(grid){

        grid.style.maxHeight =
          grid.scrollHeight + 'px';

      });

  });

})();

/* =======================================
   ギャラリー
======================================= */
hexReady(function(){
  document.querySelectorAll('.hex-gallery-start').forEach(function(galleryStart){
    var galleryStartBlock=window.hexBaseBlock(galleryStart);
    var galleryEndBlock=window.hexNextBlock(galleryStartBlock);
    var galleryEnd=null;
    while(galleryEndBlock){
      galleryEnd=galleryEndBlock.querySelector('.hex-gallery-end');
      if(galleryEnd)break;
      galleryEndBlock=window.hexNextBlock(galleryEndBlock);
    }
    if(!galleryEndBlock)return;
    var items=[];
    var currentBlock=window.hexNextBlock(galleryStartBlock);
    while(currentBlock){
      var bannerStart=currentBlock.querySelector('.hex-banner-start');
      if(bannerStart){
        var bannerEndBlock=window.hexNextBlock(currentBlock);
        var bannerEnd=null;
        while(bannerEndBlock){
          bannerEnd=bannerEndBlock.querySelector('.hex-banner-end');
          if(bannerEnd)break;
          if(bannerEndBlock===galleryEndBlock)break;
          bannerEndBlock=window.hexNextBlock(bannerEndBlock);
        }
        if(bannerEndBlock){
          var imageBlock=window.hexNextBlock(currentBlock);
          var image=null;
          while(imageBlock){
            if(imageBlock===bannerEndBlock)break;
            image=imageBlock.querySelector('img');
            if(image)break;
            imageBlock=window.hexNextBlock(imageBlock);
          }
          if(image){
            items.push({
              title:bannerStart.dataset.title||'',
              thumbTitle:bannerStart.dataset.thumbTitle||'',
              text:bannerStart.dataset.text||'',
              button:bannerStart.dataset.button||'',
              url:window.hexBuildUrl(bannerStart),
              type:bannerStart.dataset.type||'internal',
              style:bannerStart.dataset.style||'light',
              width:bannerStart.dataset.width||'100%',
              image:image.src,
              alt:image.alt||bannerStart.dataset.title||bannerStart.dataset.thumbTitle||''
            });
          }
        }
      }
      if(currentBlock===galleryEndBlock)break;
      currentBlock=window.hexNextBlock(currentBlock);
    }
    if(items.length===0)return;
    var gallery=document.createElement('div');
    var wrap=document.createElement('div');
    var mainSwiper=document.createElement('div');
    var mainWrapper=document.createElement('div');
    var pagination=document.createElement('div');
    var prev=document.createElement('div');
    var next=document.createElement('div');
    var thumbList=document.createElement('div');
    var activeIndex=0;
    gallery.className='hex-gallery';
    galleryStart.classList.forEach(function(className){
      if(className!=='hex-gallery-start'){
        gallery.classList.add(className);
      }
    });
    if(items.length===1){
      gallery.classList.add('is-single');
    }
    wrap.className='hex-gallery-wrap';
    mainSwiper.className='swiper hex-gallery-main-swiper';
    mainWrapper.className='swiper-wrapper';
    pagination.className='hex-gallery-pagination';
    prev.className='hex-gallery-main-nav hex-gallery-main-prev';
    next.className='hex-gallery-main-nav hex-gallery-main-next';
    thumbList.className='hex-gallery-thumb-list';
    prev.innerHTML='<i class="fa-solid fa-chevron-left"></i>';
    next.innerHTML='<i class="fa-solid fa-chevron-right"></i>';
    items.forEach(function(item){
      var slide=document.createElement('div');
      var banner=document.createElement('div');
      var imageBox=document.createElement('div');
      var image=document.createElement('img');
      var overlay=document.createElement('div');
      var inner=document.createElement('div');
      slide.className='swiper-slide';
      banner.className='hex-banner';
      imageBox.className='hex-banner-image';
      overlay.className='hex-banner-overlay';
      inner.className='hex-banner-inner';
      image.src=item.image;
      image.alt=item.alt;
      imageBox.appendChild(image);
      if(item.title){
        var title=document.createElement('h2');
        title.className='hex-banner-title';
        title.textContent=item.title;
        inner.appendChild(title);
      }
      if(item.text){
        var text=document.createElement('div');
        text.className='hex-banner-text';
        text.innerHTML=item.text;
        inner.appendChild(text);
      }
      if(item.button){
        if(item.url){
          var buttonWrap=document.createElement('div');
          var buttonEl=document.createElement('a');
          var buttonTitle=document.createElement('span');
          var buttonIcon=document.createElement('span');
          var buttonI=document.createElement('i');
          buttonWrap.className='hex-banner-button';
          buttonEl.className='hex-btn-main '+item.style;
          buttonEl.style.width=item.width;
          buttonEl.href=item.url;
          window.hexSetExternal(buttonEl,item.type);
          buttonTitle.className='hex-btn-main-title';
          buttonTitle.textContent=item.button;
          buttonIcon.className='hex-btn-main-icon';
          buttonI.className=window.hexIconClass(item.type);
          buttonIcon.appendChild(buttonI);
          buttonEl.appendChild(buttonTitle);
          buttonEl.appendChild(buttonIcon);
          buttonWrap.appendChild(buttonEl);
          inner.appendChild(buttonWrap);
        }
      }
      banner.appendChild(imageBox);
      if(item.button){
        banner.appendChild(overlay);
      }
      if(item.title||item.text||item.button){
        banner.appendChild(inner);
      }
      slide.appendChild(banner);
      mainWrapper.appendChild(slide);
    });
    mainSwiper.appendChild(mainWrapper);
    mainSwiper.appendChild(pagination);

    wrap.appendChild(mainSwiper);
    wrap.appendChild(prev);
    wrap.appendChild(next);
    if(items.length>1){
      wrap.appendChild(thumbList);
    }
    gallery.appendChild(wrap);
    galleryStartBlock.parentNode.insertBefore(gallery,galleryStartBlock);
    var removeBlock=galleryStartBlock;
    while(removeBlock){
      var nextRemoveBlock=window.hexNextBlock(removeBlock);
      removeBlock.remove();
      if(removeBlock===galleryEndBlock)break;
      removeBlock=nextRemoveBlock;
    }
    if(items.length===1)return;
    if(typeof Swiper==='undefined')return;
    var useLoop=items.length>=2;
    var gallerySwiper=null;
    function normalizeIndex(index){
      var max=items.length;
      var result=index%max;
      if(result<0){
        result=result+max;
      }
      return result;
    }
    function makeThumb(index){
      var realIndex=normalizeIndex(index);
      var item=items[realIndex];
      var thumb=document.createElement('div');
      var thumbImg=document.createElement('img');
      thumb.className='hex-gallery-thumb';
      if(item.thumbTitle){
        thumb.classList.add('has-thumb-title');
      }else{
        thumb.classList.add('no-thumb-title');
      }
      thumb.dataset.index=realIndex;
      thumbImg.src=item.image;
      thumbImg.alt=item.alt;
      thumb.appendChild(thumbImg);
      if(item.thumbTitle){
        var thumbTitle=document.createElement('div');
        thumbTitle.className='hex-gallery-thumb-title';
        thumbTitle.textContent=item.thumbTitle;
        thumb.appendChild(thumbTitle);
      }
      if(realIndex===activeIndex){
        thumb.classList.add('is-active');
      }
      thumb.addEventListener('click',function(){
        if(gallerySwiper){
          if(useLoop){
            gallerySwiper.slideToLoop(realIndex,500);
          }else{
            gallerySwiper.slideTo(realIndex,500);
          }
        }
      });
      return thumb;
    }
    function setActiveThumb(index){
      activeIndex=normalizeIndex(index);
      thumbList.textContent='';
      if(items.length<=4){
        items.forEach(function(item,i){
          thumbList.appendChild(makeThumb(i));
        });
      }else{
        thumbList.appendChild(makeThumb(activeIndex-2));
        thumbList.appendChild(makeThumb(activeIndex-1));
        thumbList.appendChild(makeThumb(activeIndex));
        thumbList.appendChild(makeThumb(activeIndex+1));
        thumbList.appendChild(makeThumb(activeIndex+2));
      }
    }
    gallerySwiper=new Swiper(mainSwiper,{
      slidesPerView:1,
      centeredSlides:false,
      loop:useLoop,
      speed:500,
      grabCursor:true,
      effect:'slide',
      navigation:{
        prevEl:prev,
        nextEl:next
      },
      pagination:{
        el:pagination,
        clickable:true
      },
      on:{
        init:function(){
          setActiveThumb(0);
        },
        slideChange:function(){
          setActiveThumb(this.realIndex);
        }
      }
    });
  });
});

/* =======================================
   バナー
======================================= */
hexReady(function(){
  document.querySelectorAll('.hex-banner-start').forEach(function(start){
    var startBlock=window.hexBaseBlock(start);
    var endBlock=window.hexNextBlock(startBlock);
    var end=null;
    while(endBlock){
      end=endBlock.querySelector('.hex-banner-end');
      if(end)break;
      endBlock=window.hexNextBlock(endBlock);
    }
    if(!end)return;
    if(!endBlock)return;
    var imageBlock=window.hexNextBlock(startBlock);
    var image=null;
    while(imageBlock){
      if(imageBlock===endBlock)break;
      image=imageBlock.querySelector('img');
      if(image)break;
      imageBlock=window.hexNextBlock(imageBlock);
    }
    var title=start.dataset.title||'';
    var text=start.dataset.text||'';
    var button=start.dataset.button||'';
    var buttonWidth=start.dataset.width||'100%';
    var buttonType=start.dataset.type||'internal';
    var buttonStyle=start.dataset.style||'light';
    var bannerUrl=window.hexBuildUrl(start);
    var banner=document.createElement('div');
    var imageBox=document.createElement('div');
    var imageClone=null;
    var overlay=document.createElement('div');
    var inner=document.createElement('div');
    banner.className='hex-banner';
    if(!image){
      banner.classList.add('hex-banner-no-image');
    }
    imageBox.className='hex-banner-image';
    overlay.className='hex-banner-overlay';
    inner.className='hex-banner-inner';
    if(image){
      var imageClone=image.cloneNode(true);

      if(bannerUrl&&!button){
        var imageLink=document.createElement('a');
        imageLink.className='hex-banner-image-link';
        imageLink.href=bannerUrl;
        window.hexSetExternal(imageLink,buttonType);
        imageLink.appendChild(imageClone);
        imageBox.appendChild(imageLink);
      }else{
        imageBox.appendChild(imageClone);
      }
    }
    if(title){
      var titleEl=document.createElement('h2');
      titleEl.className='hex-banner-title';
      titleEl.textContent=title;
      inner.appendChild(titleEl);
    }
    if(text){
      var textEl=document.createElement('div');
      textEl.className='hex-banner-text';
      textEl.innerHTML=text;
      inner.appendChild(textEl);
    }
    if(button){
      if(bannerUrl){
        var buttonWrap=document.createElement('div');
        var buttonEl=document.createElement('a');
        var buttonTitle=document.createElement('span');
        var buttonIcon=document.createElement('span');
        var buttonI=document.createElement('i');
        buttonWrap.className='hex-banner-button';
        buttonEl.className='hex-btn-main '+buttonStyle;
        buttonEl.style.width=buttonWidth;
        buttonEl.href=bannerUrl;
        window.hexSetExternal(buttonEl,buttonType);
        buttonTitle.className='hex-btn-main-title';
        buttonTitle.textContent=button;
        buttonIcon.className='hex-btn-main-icon';
        buttonI.className=window.hexIconClass(buttonType);
        buttonIcon.appendChild(buttonI);
        buttonEl.appendChild(buttonTitle);
        buttonEl.appendChild(buttonIcon);
        buttonWrap.appendChild(buttonEl);
        inner.appendChild(buttonWrap);
      }
    }
    banner.appendChild(imageBox);
    if(button){
      banner.appendChild(overlay);
    }
    if(title||text||button){
      banner.appendChild(inner);
    }
    startBlock.parentNode.insertBefore(banner,startBlock);
    var current=startBlock;
    while(current){
      var next=window.hexNextBlock(current);
      current.remove();
      if(current===endBlock)break;
      current=next;
    }
  });
});

/* =======================================
   画像グリッド
======================================= */
hexReady(function(){
  ['2','3','4','5','6'].forEach(function(col){
    document.querySelectorAll('.hex-image-grid'+col+'-start').forEach(function(start){
      var startBlock=window.hexBaseBlock(start);
      var endBlock=window.hexNextBlock(startBlock);
      var end=null;
      while(endBlock){
        end=endBlock.querySelector('.hex-image-grid'+col+'-end');
        if(end)break;
        endBlock=window.hexNextBlock(endBlock);
      }
      if(!end)return;
      if(!endBlock)return;
      var images=[];
      var currentBlock=window.hexNextBlock(startBlock);
      while(currentBlock){
        if(currentBlock===endBlock)break;
        currentBlock.querySelectorAll('img').forEach(function(img){
          images.push({
            img:img,
            link:img.closest('a')
          });
        });
        currentBlock=window.hexNextBlock(currentBlock);
      }
      if(images.length===0)return;
      var grid=document.createElement('div');
      grid.className='hex-image-grid hex-image-grid'+col;
      images.forEach(function(itemData){
        var item=document.createElement('div');
        var clone=itemData.img.cloneNode(true);
        item.className='hex-image-grid-item';
        if(itemData.link){
          var link=itemData.link.cloneNode(false);
          link.appendChild(clone);
          item.appendChild(link);
        }else{
          item.appendChild(clone);
        }
        grid.appendChild(item);
      });
      startBlock.parentNode.insertBefore(grid,startBlock);
      var removeBlock=startBlock;
      while(removeBlock){
        var nextRemoveBlock=window.hexNextBlock(removeBlock);
        removeBlock.remove();
        if(removeBlock===endBlock)break;
        removeBlock=nextRemoveBlock;
      }
    });
  });
});

/* =======================================
   カード
======================================= */
function hexApplyCardColors(element,colors){
  var background=(colors.bgColor||'').trim();
  var frameColor=(colors.frameColor||'').trim();
  var frame='2px solid '+frameColor;
  // CMSで指定した色を、セクション固有のカード装飾より優先する。
  if(background&&CSS.supports('color',background)){
    element.style.setProperty('background-color',background,'important');
  }
  if(frameColor&&CSS.supports('border',frame)){
    element.style.setProperty('border',frame,'important');
  }
}

hexReady(function(){
  var CARD_SLIDE_INTERVAL=3000;
  var cardSlides=[];
  var slideReduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  var slideObserver=typeof IntersectionObserver==='function'
    ?new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        var state=cardSlides.find(function(item){return item.box===entry.target;});
        if(state){state.visible=entry.isIntersecting;syncCardSlide(state);}
      });
    }):null;

  function syncCardSlide(state){
    if(state.fadeTimer&&(!state.box.isConnected||!state.visible||document.hidden||slideReduced.matches)){
      window.clearTimeout(state.fadeTimer);
      state.finishFade();
    }
    if(slideReduced.matches&&state.index!==0){
      state.images[state.index].classList.remove('is-active');
      state.images[state.index].setAttribute('aria-hidden','true');
      state.images[0].classList.add('is-active');
      state.images[0].removeAttribute('aria-hidden');
      state.index=0;
    }
    var playing=state.box.isConnected&&state.visible&&
      !document.hidden&&!slideReduced.matches;
    if(!playing){
      window.clearInterval(state.timer);
      state.timer=0;
      if(!state.box.isConnected&&slideObserver){slideObserver.unobserve(state.box);}
      return;
    }
    if(state.timer){return;}
    state.timer=window.setInterval(function(){advanceCardSlide(state);},state.interval);
  }

  function advanceCardSlide(state){
    if(!state.box.isConnected){syncCardSlide(state);return;}
    if(slideReduced.matches||document.hidden||!state.visible||state.fadeTimer)return;
    var next=(state.index+1)%state.images.length;
    /* 読み込みエラー画像を避け、未読込なら現在の画像を保つ。 */
    while(next!==state.index&&state.images[next].dataset.hexSlideFailed==='1'){
      next=(next+1)%state.images.length;
    }
    var image=state.images[next];
    if(next===state.index||!image.complete||!image.naturalWidth){return;}
    state.images[state.index].classList.remove('is-active');
    state.images[state.index].setAttribute('aria-hidden','true');
    if(state.box.closest('.hex-audience-grid')){
      state.index=next;
      state.finishFade=function(){
        image.classList.add('is-active');
        image.removeAttribute('aria-hidden');
        state.fadeTimer=0;
        state.finishFade=null;
      };
      state.fadeTimer=window.setTimeout(state.finishFade,280);
      return;
    }
    image.classList.add('is-active');
    image.removeAttribute('aria-hidden');
    state.index=next;
  }

  function setupCardSlide(box,interval){
    var images=Array.from(box.querySelectorAll('img'));
    if(images.length<2){return;}
    box.classList.add('has-slideshow');
    box.dataset.slideInterval=String(interval);
    images.forEach(function(image,index){
      image.classList.toggle('is-active',index===0);
      if(index){image.setAttribute('aria-hidden','true');}
      image.addEventListener('error',function(){image.dataset.hexSlideFailed='1';});
    });
    var state={box:box,images:images,index:0,interval:interval,
      visible:!slideObserver,timer:0,fadeTimer:0,finishFade:null};
    cardSlides.push(state);
    if(slideObserver){slideObserver.observe(box);}
    return state;
  }

  function syncAllCardSlides(){cardSlides.forEach(syncCardSlide);}
  document.addEventListener('visibilitychange',syncAllCardSlides);
  if(slideReduced.addEventListener){
    slideReduced.addEventListener('change',syncAllCardSlides);
  }
  ['1','2','3','4','5','6'].forEach(function(col){
    document.querySelectorAll('.hex-card-grid'+col+'-start').forEach(function(gridStart){
      var gridStartBlock=window.hexBaseBlock(gridStart);
      var gridEndBlock=window.hexNextBlock(gridStartBlock);
      var gridEnd=null;
      while(gridEndBlock){
        gridEnd=gridEndBlock.querySelector('.hex-card-grid'+col+'-end');
        if(gridEnd)break;
        gridEndBlock=window.hexNextBlock(gridEndBlock);
      }
      if(!gridEnd)return;
      if(!gridEndBlock)return;
      var cards=[];
      var currentBlock=window.hexNextBlock(gridStartBlock);
      while(currentBlock){
        var cardStart=currentBlock.querySelector('.hex-card-start');
        if(cardStart){
          var cardEndBlock=window.hexNextBlock(currentBlock);
          var cardEnd=null;
          while(cardEndBlock){
            cardEnd=cardEndBlock.querySelector('.hex-card-end');
            if(cardEnd)break;
            if(cardEndBlock===gridEndBlock)break;
            cardEndBlock=window.hexNextBlock(cardEndBlock);
          }
          if(cardEnd&&cardEndBlock){
            var imageBlock=window.hexNextBlock(currentBlock);
            var images=[];
            while(imageBlock&&imageBlock!==cardEndBlock){
              imageBlock.querySelectorAll('img').forEach(function(image){
                if(image.src){images.push({src:image.src,
                  alt:image.alt||cardStart.dataset.title||''});}
              });
              imageBlock=window.hexNextBlock(imageBlock);
            }
            var slideInterval=Number(cardStart.dataset.slideInterval||
              gridStart.dataset.slideInterval);
            if(!Number.isFinite(slideInterval)||slideInterval<1000){
              slideInterval=CARD_SLIDE_INTERVAL;
            }
            cards.push({
              title:cardStart.dataset.title||'',
              text:cardStart.dataset.text||'',
              detail:cardStart.dataset.detail||'詳しく見る',
              button:cardStart.dataset.button||'',
              url:window.hexBuildUrl(cardStart),
              type:cardStart.dataset.type||'internal',
              style:cardStart.dataset.style||'light',
              bgColor:cardStart.dataset.bgColor,
              frameColor:cardStart.dataset.frameColor,
              col:cardStart.dataset.col||'4',
              image:images.length?images[0].src:'',
              images:images,
              slideInterval:slideInterval
            });
          }
        }
        if(currentBlock===gridEndBlock)break;
        currentBlock=window.hexNextBlock(currentBlock);
      }
      if(cards.length===0)return;
      var grid=document.createElement('div');
      grid.className='hex-card-grid hex-card-grid'+col;
      Array.from(gridStart.classList).forEach(function(className){
        if(className!=='hex-card-grid'+col+'-start'){
          grid.classList.add(className);
        }
      });
      cards.forEach(function(cardData){
        var card=document.createElement('div');
        var body=document.createElement('div');
        var head=document.createElement('div');
        var title=document.createElement('h4');
        var text=document.createElement('p');
        card.className='hex-card '+cardData.style;
        hexApplyCardColors(card,cardData);
        if(cardData.image){
          card.classList.add('has-image');
        }else{
          card.classList.add('no-image');
        }
        body.className='hex-card-body';
        head.className='hex-card-head';
        title.className='hex-card-title';
        text.className='hex-card-text';
        text.innerHTML=cardData.title;
        text.innerHTML=cardData.text;
        if(cardData.image){
          var imageBox=document.createElement('div');
          imageBox.className='hex-card-image';
          cardData.images.forEach(function(item){
            var image=document.createElement('img');
            image.src=item.src;
            image.alt=item.alt;
            imageBox.appendChild(image);
          });
          card.appendChild(imageBox);
          setupCardSlide(imageBox,cardData.slideInterval);
        }
        if(cardData.title){
          if(cardData.url){
            if(!cardData.button){
              var titleLink=document.createElement('a');
              var titleText=document.createElement('span');
              var titleDetail=document.createElement('span');
              var titleIcon=document.createElement('span');
              var titleI=document.createElement('i');

              titleLink.className='hex-card-title-link';
              titleLink.href=cardData.url;
              window.hexSetExternal(titleLink,cardData.type);

              titleText.className='hex-card-title-text';
              titleText.innerHTML=cardData.title;

              titleDetail.className='hex-link-detail';
              titleDetail.textContent=cardData.detail;

              titleIcon.className='hex-link-icon';
              titleI.className=window.hexIconClass(cardData.type);

              titleIcon.appendChild(titleI);
              titleLink.appendChild(titleText);
              titleLink.appendChild(titleDetail);
              titleLink.appendChild(titleIcon);
              title.appendChild(titleLink);
            }else{
              title.innerHTML=cardData.title;
            }
          }else{
            title.innerHTML=cardData.title;
          }

          head.appendChild(title);
          body.appendChild(head);
        }
        if(cardData.text){
          body.appendChild(text);
        }
        if(cardData.button){
          if(cardData.url){
            var buttonWrap=document.createElement('div');
            var buttonEl=document.createElement('a');
            var buttonTitle=document.createElement('span');
            var buttonIcon=document.createElement('span');
            var buttonI=document.createElement('i');
            buttonWrap.className='hex-card-button hex-col-'+cardData.col;
            buttonEl.className='hex-btn-main '+cardData.style;
            buttonEl.href=cardData.url;
            window.hexSetExternal(buttonEl,cardData.type);
            buttonTitle.className='hex-btn-main-title';
            buttonTitle.textContent=cardData.button;
            buttonIcon.className='hex-btn-main-icon';
            buttonI.className=window.hexIconClass(cardData.type);
            buttonIcon.appendChild(buttonI);
            buttonEl.appendChild(buttonTitle);
            buttonEl.appendChild(buttonIcon);
            buttonWrap.appendChild(buttonEl);
            body.appendChild(buttonWrap);
          }
        }
        card.appendChild(body);
        grid.appendChild(card);
      });
      gridStartBlock.parentNode.insertBefore(grid,gridStartBlock);
      if(grid.classList.contains('hex-service-grid')){
        Array.from(grid.children).forEach(function(card,index){
          card.setAttribute('data-service-progress',(index+1)+' / '+cards.length);
          card.querySelector('.hex-card-body').setAttribute('data-service-number',String(index+1).padStart(2,'0'));
        });
      }
      setupAudienceGrid(grid);
      var sliderModes={pc:gridStart.dataset.sliderPc,sp:gridStart.dataset.sliderSp};
      var removeBlock=gridStartBlock;
      while(removeBlock){
        var nextRemoveBlock=window.hexNextBlock(removeBlock);
        removeBlock.remove();
        if(removeBlock===gridEndBlock)break;
        removeBlock=nextRemoveBlock;
      }
      // Finish removing CMS source blocks before splitting their ancestor wrappers.
      var mounted=grid.classList.contains('hex-hero-clip-cards')&&window.hexHero&&
        window.hexHero.mountClipCards(grid);
      if(!mounted)setupResponsiveCardSlider(grid,sliderModes);
      syncAllCardSlides();
    });
  });
});

/* PC/SPの指定を切り替える。カード本体は作り直さず、各演出の枠だけ解除する。 */
function setupResponsiveCardSlider(grid,modes){
  var mobile=window.matchMedia('(max-width:768px)');
  var active=null,activeAudienceStack=false,cleanup=null;
  ['pc','sp'].forEach(function(device){
    var value=modes[device];
    var allowed=['normal','vertical','horizontal','scroll'];
    modes[device]=allowed.indexOf(value)!==-1?value:'';
    if(modes[device])grid.setAttribute('data-slider-'+device,modes[device]);
  });
  function sync(){
    var mode=modes[mobile.matches?'sp':'pc'];
    var audienceStack=mobile.matches&&mode==='horizontal'&&grid.classList.contains('hex-audience-grid');
    if(mode===active&&audienceStack===activeAudienceStack)return;
    if(cleanup)cleanup();
    cleanup=null;active=mode;activeAudienceStack=audienceStack;
    if(mode==='normal'||mode==='scroll')cleanup=setupCardCarousel(grid,mode);
    else if(mode)cleanup=setupCardStack(grid,mode);
    document.dispatchEvent(new Event('hex:card-slider-mode-changed'));
  }
  if(mobile.addEventListener)mobile.addEventListener('change',sync);
  else mobile.addListener(sync);
  sync();
}

/* 共通カード：通常グリッドの各位置へ、縦スクロールで順番に収める。 */
function setupCardStack(grid,mode){
  mode=mode==='horizontal'?'horizontal':'vertical';
  if(grid.dataset.slider===mode)return;
  var cards=Array.from(grid.children);
  if(!cards.length)return;
  var destroyed=false,originalStyle=grid.getAttribute('style');
  var originalMotionOff=grid.classList.contains('hex-motion-auto-off');
  var originalTransforms=cards.map(function(card){return card.style.transform;});
  grid.dataset.slider=mode;
  var fromRight=mode==='horizontal';
  grid.classList.add('hex-card-stack','hex-motion-auto-off');
  var audienceStack=fromRight&&window.innerWidth<=768&&grid.classList.contains('hex-audience-grid');
  var stacking=grid.classList.contains('hex-card-grid1')||audienceStack;
  grid.classList.toggle('hex-card-audience-stack',audienceStack);
  // SP audience horizontal shares one frame, keeping the grid's original width.
  var slides=cards.map(function(card,index){
    if(!stacking){card.classList.add('hex-card-stack-slide');return card;}
    var slide=document.createElement('div');
    slide.className='hex-card-stack-slide';
    slide.style.zIndex=String(index+1);
    grid.appendChild(slide);slide.appendChild(card);
    return slide;
  });
  // Keep CMS ancestors from becoming independent scroll containers.
  for(var parent=grid.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
    if(parent.matches('.gc_auto_body,.content,.content_body,.hex-bg-range,[id^="gc_auto_frame_"],'+
      '.gc_auto_frame_spotitem,.gc_auto_frame_spotitem_basewidth,.gc_auto_frame_spotitem_box,.gc_auto_frame_spotitem_body')){
      parent.classList.add('hex-rise-flow-root');
    }
  }
  var section=grid.closest('.gc_auto_frame_background[id^="gc_auto_frame_"],.gc_auto_frame_footer')||grid.closest('section,.hex-bg-range');
  var runway=null,scene=null,travel=0,cardTravel=0,arrivals=[],pinTop=0,scrollFrame=0;
  var layoutWidth=0,deferredLayout=false;
  var screenPinned=false;
  var continuationPairs=[],tail=null;
  var reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
  // One scene owns the section; any additional group keeps its normal grid.
  if(section&&!section.classList.contains('hex-card-stack-section')&&!section.closest('.hex-card-stack-scene')){
    runway=document.createElement('div');runway.className='hex-card-stack-runway';
    scene=document.createElement('div');scene.className='hex-card-stack-scene hex-motion-auto-off';
    if(fromRight)scene.classList.add('hex-card-stack-horizontal');
    // Split after the grid, preserving nested CMS wrappers and existing nodes.
    // Only the prefix is pinned; trailing content stays after the runway in flow.
    var splitAncestors=[];
    for(var splitParent=grid.parentElement;splitParent&&splitParent!==section;splitParent=splitParent.parentElement){
      splitAncestors.unshift(splitParent);
    }
    var range=document.createRange();
    range.setStartAfter(grid);range.setEnd(section,section.childNodes.length);
    var trailing=range.extractContents();
    // Partial wrapper clones are continuations, not new section entrances.
    // Retain their surface, but do not repeat the top wave, border or decoration.
    var continuation=trailing.firstElementChild;
    splitAncestors.forEach(function(original){
      if(!continuation)return;
      continuationPairs.push({original:original,clone:continuation});
      if(original.classList.contains('hex-bg-range')){
        continuation.classList.add('hex-card-stack-continuation');
        continuation.removeAttribute('data-border-color');
        Array.from(continuation.classList).forEach(function(name){
          if(/^hex-bg-(?:wave|curve|round|slant|triangle|random|decoration|has-decoration)/.test(name))continuation.classList.remove(name);
        });
      }
      continuation=continuation.firstElementChild;
    });
    // Partial ancestor clones from Range must not duplicate live wrapper IDs.
    trailing.querySelectorAll('[id]').forEach(function(node){
      if(document.getElementById(node.id))node.removeAttribute('id');
    });
    while(section.firstChild)scene.appendChild(section.firstChild);
    runway.appendChild(scene);section.appendChild(runway);
    tail=document.createElement('div');tail.className='hex-card-stack-tail';
    tail.appendChild(trailing);section.appendChild(tail);
    section.classList.add('hex-card-stack-section');
    grid.classList.add('is-section-scene');
  }
  function releaseScreenPin(){
    if(!screenPinned)return;
    screenPinned=false;
    scene.style.position='';scene.style.left='';scene.style.width='';
  }
  function syncScreenPin(rawProgress){
    var active=fromRight&&window.innerWidth<=768&&!reduced.matches&&
      travel>0&&rawProgress>=0&&rawProgress<travel;
    if(!active){releaseScreenPin();return;}
    if(screenPinned)return;
    // Pin the entire scene to the viewport during SP horizontal motion.
    // The explicit runway height keeps its flow space and release boundary.
    var box=runway.getBoundingClientRect();
    scene.style.left=box.left+'px';scene.style.width=box.width+'px';
    scene.style.position='fixed';
    screenPinned=true;
  }
  function renderStack(){
    scrollFrame=0;
    if(destroyed||!scene)return;
    var rawProgress=pinTop-runway.getBoundingClientRect().top;
    syncScreenPin(rawProgress);
    var progress=Math.max(0,Math.min(travel,rawProgress));
    slides.forEach(function(slide,index){
      var motion=arrivals[index];
      var offset=motion?Math.max(0,motion.distance-Math.max(0,progress-motion.start)):0;
      // Avoid fractional-device-pixel shimmer while Safari's inertia settles.
      if(fromRight&&window.innerWidth<=768){
        var pixelRatio=window.devicePixelRatio||1;
        offset=Math.round(offset*pixelRatio)/pixelRatio;
      }
      var value=reduced.matches?'none':fromRight
        ?'translate3d('+offset+'px,0,0)':'translate3d(0,'+offset+'px,0)';
      if(slide.style.transform!==value)slide.style.transform=value;
    });
    if(grid.classList.contains('hex-service-grid')){
      // 1枚目が固定へ入る直前も、下端が画面内なら背景を補完する。
      var fillActive=window.innerWidth>768&&!reduced.matches&&rawProgress<=travel;
      var fillViewport=window.hexViewportHeight?window.hexViewportHeight():window.innerHeight;
      var fills=cards.map(function(card){
        return fillActive?Math.max(0,Math.ceil(fillViewport-card.getBoundingClientRect().bottom)):0;
      });
      cards.forEach(function(card,index){
        var fill=fills[index]+'px';
        if(card.style.getPropertyValue('--hex-service-bottom-fill')!==fill){
          card.style.setProperty('--hex-service-bottom-fill',fill);
        }
      });
    }
    if(deferredLayout&&(rawProgress<0||rawProgress>travel)){
      deferredLayout=false;queue();
    }
  }
  function queueScroll(){if(scene&&!scrollFrame)scrollFrame=requestAnimationFrame(renderStack);}
  if(scene)window.addEventListener('scroll',queueScroll,{passive:true});
  var frame=0;
  function updateSceneExtent(viewportHeight){
    var minimumHeight=fromRight&&window.innerWidth<=768&&!reduced.matches
      ?Math.max(0,viewportHeight-pinTop)+'px':'';
    if(scene.style.minHeight!==minimumHeight)scene.style.minHeight=minimumHeight;
    // PC vertical: keep the completed cards pinned while the following content
    // enters from the screen bottom and reaches its normal place below them.
    var tailTravel=!fromRight&&window.innerWidth>768&&!reduced.matches&&tail&&tail.offsetHeight>0
      ?Math.max(0,viewportHeight-pinTop-scene.offsetHeight):0;
    travel=cardTravel+tailTravel;
    var runwayHeight=(scene.offsetHeight+(reduced.matches?0:travel))+'px';
    if(runway.style.height!==runwayHeight)runway.style.height=runwayHeight;
  }
  function layout(){
    frame=0;
    if(destroyed||!grid.isConnected)return;
    var viewportHeight=window.hexViewportHeight?window.hexViewportHeight():window.innerHeight;
    var viewportWidth=document.documentElement.clientWidth||window.innerWidth;
    var rawProgress=scene?pinTop-runway.getBoundingClientRect().top:-1;
    // Safari toolbar-height changes must not move the pin or recompute slide
    // distances during horizontal motion. Width changes still rebuild normally.
    if(scene&&fromRight&&window.innerWidth<=768&&!reduced.matches&&travel>0&&
      layoutWidth===viewportWidth&&rawProgress>=0&&rawProgress<=travel){
      deferredLayout=true;
      updateSceneExtent(viewportHeight);
      renderStack();
      return;
    }
    deferredLayout=false;
    layoutWidth=viewportWidth;
    releaseScreenPin();
    var firstHeight=0;
    var cardHeights=[];
    cards.forEach(function(card,index){
      var cardHeight=card.getBoundingClientRect().height;
      if(index===0)firstHeight=cardHeight;
      cardHeights.push(cardHeight);
    });
    // Resolve clamp()/calc() header heights through layout, including SP overrides.
    var headerProbe=document.createElement('div');
    headerProbe.style.cssText='position:fixed;top:0;left:0;width:0;padding:0;border:0;visibility:hidden;pointer-events:none;';
    headerProbe.style.height=window.innerWidth<=768
      ?'var(--header_height_smartphone,80px)':'var(--header_height,80px)';
    document.body.appendChild(headerProbe);
    var headerHeight=headerProbe.getBoundingClientRect().height||80;
    headerProbe.remove();
    // Center the first card below the header; tall cards stop at the header edge.
    var firstTop=Math.max(headerHeight,(viewportHeight+headerHeight-firstHeight)/2);
    var stackHeight=Math.ceil(Math.max.apply(Math,cardHeights));
    if(stacking&&grid.style.getPropertyValue('--hex-card-stack-height')!==stackHeight+'px'){
      grid.style.setProperty('--hex-card-stack-height',stackHeight+'px');
    }
    // Grid1 shares a bottom-aligned frame; grid2-6 retain their natural grid slots.
    var gridTop=stacking?firstTop-(stackHeight-firstHeight):firstTop-cards[0].offsetTop;
    if(scene){
      var gridLeft=grid.getBoundingClientRect().left;
      travel=0;
      if(stacking){
        var step=fromRight?Math.max(grid.offsetWidth+24,viewportWidth-gridLeft+1)
          :Math.max(stackHeight+24,viewportHeight-gridTop);
        travel=Math.max(0,cards.length-1)*step;
        arrivals=cards.map(function(card,index){return {start:0,distance:index*step};});
      }else{
        arrivals=cards.map(function(card,index){
          if(index===0)return {start:0,distance:0};
          var distance=fromRight
            ?Math.max(card.offsetWidth+24,viewportWidth-(gridLeft+card.offsetLeft)+1)
            :Math.max(cardHeights[index]+24,viewportHeight-(gridTop+card.offsetTop));
          var motion={start:travel,distance:distance};
          travel+=distance;
          return motion;
        });
      }
      var cardOffset=grid.getBoundingClientRect().top-scene.getBoundingClientRect().top;
      pinTop=gridTop-cardOffset;
      var sceneTop=pinTop+'px';
      if(scene.style.top!==sceneTop)scene.style.top=sceneTop;
      // The sticky scene must cover the screen even when its content ends above
      // the viewport bottom. Include this height in release/tail geometry.
      var backgroundStart=(cardOffset+grid.offsetHeight)+'px';
      if(scene.style.getPropertyValue('--hex-card-stack-background-start')!==backgroundStart){
        scene.style.setProperty('--hex-card-stack-background-start',backgroundStart);
      }
      cardTravel=travel;
      updateSceneExtent(viewportHeight);
      renderStack();
    }
    if(stacking||fromRight){
      var surface='';
      for(var owner=grid;owner&&owner!==document.documentElement;owner=owner.parentElement){
        var style=getComputedStyle(owner),color=style.backgroundColor;
        if(color&&color!=='transparent'&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(color)){surface=color;break;}
        var rangeColor=style.getPropertyValue('--hex-bg-range-color').trim();
        if(rangeColor){surface=rangeColor;break;}
      }
      grid.style.setProperty('--hex-card-stack-auto-surface',surface||'#fafafa');
      if(scene)scene.style.setProperty('--hex-card-stack-background-color',surface||'#fafafa');
    }
  }
  function queue(){if(!destroyed&&!frame)frame=requestAnimationFrame(layout);}
  if(window.ResizeObserver){
    var observer=new ResizeObserver(queue);
    cards.forEach(function(card){observer.observe(card);});
    if(section)observer.observe(section);
  }
  document.addEventListener('hex:home-overlap-measured',queue);
  document.addEventListener('hex:hero-layout-updated',queue);
  grid.addEventListener('load',queue,true);
  window.addEventListener('hex:viewport-resize',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  if(reduced.addEventListener)reduced.addEventListener('change',queue);
  else reduced.addListener(queue);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(queue);
  layout();
  return function(){
    destroyed=true;
    releaseScreenPin();
    cancelAnimationFrame(frame);cancelAnimationFrame(scrollFrame);
    if(observer)observer.disconnect();
    window.removeEventListener('scroll',queueScroll);
    window.removeEventListener('resize',queue);
    window.removeEventListener('hex:viewport-resize',queue);
    document.removeEventListener('hex:home-overlap-measured',queue);
    document.removeEventListener('hex:hero-layout-updated',queue);
    grid.removeEventListener('load',queue,true);
    if(reduced.removeEventListener)reduced.removeEventListener('change',queue);
    else reduced.removeListener(queue);
    if(scene){
      while(scene.firstChild)section.insertBefore(scene.firstChild,runway);
      // Rejoin partial CMS/background wrappers instead of accumulating clones.
      continuationPairs.slice().reverse().forEach(function(pair){
        while(pair.clone.firstChild)pair.original.appendChild(pair.clone.firstChild);
        pair.clone.remove();
      });
      while(tail.firstChild)section.insertBefore(tail.firstChild,runway);
      tail.remove();runway.remove();
      section.classList.remove('hex-card-stack-section');
    }
    cards.forEach(function(card,index){
      card.style.transform=originalTransforms[index];
      if(grid.classList.contains('hex-service-grid'))card.style.removeProperty('--hex-service-bottom-fill');
      if(stacking){grid.insertBefore(card,slides[index]);slides[index].remove();}
      else card.classList.remove('hex-card-stack-slide');
    });
    grid.classList.remove('hex-card-stack','is-section-scene','hex-card-audience-stack');
    grid.classList.toggle('hex-motion-auto-off',originalMotionOff);
    if(originalStyle===null)grid.removeAttribute('style');else grid.setAttribute('style',originalStyle);
    delete grid.dataset.slider;
  };
}

/* 共通カード：data-slider="normal" で中央拡大カルーセル。 */
function setupCardCarousel(grid,mode,options){
  var scrolling=mode==='scroll';
  var staffNormal=mode==='normal'&&grid.classList.contains('hex-staff-slider');
  var tiktok=grid.classList.contains('hex-tiktok-grid');
  var uniformCards=scrolling||tiktok;
  var originalGridClass=grid.className,scrollCardWidth=0;
  var cards=Array.from(grid.children);
  if(!cards.length)return;
  var originalLabel=grid.getAttribute('aria-label');
  var originalRole=grid.getAttribute('role');
  var originalDescription=grid.getAttribute('aria-roledescription');
  var originalMotionOff=grid.classList.contains('hex-motion-auto-off');
  var originalStyle=grid.getAttribute('style'),destroyed=false;
  grid.dataset.slider=scrolling?'scroll':'normal';
  grid.classList.toggle('hex-card-carousel-scroll',scrolling);
  grid.classList.add('hex-card-carousel','hex-motion-auto-off');
  grid.setAttribute('role','region');
  grid.setAttribute('aria-roledescription','カルーセル');
  grid.setAttribute('aria-label','カードスライダー');
  var viewport=document.createElement('div');
  viewport.className='hex-card-carousel-viewport';
  grid.appendChild(viewport);
  var slides=cards.map(function(card,index){
    var slide=document.createElement('div');
    slide.className='hex-card-carousel-slide';
    slide.setAttribute('role','group');
    slide.setAttribute('aria-roledescription','スライド');
    slide.setAttribute('aria-label',(index+1)+' / '+cards.length);
    slide.appendChild(card);
    viewport.appendChild(slide);
    return slide;
  });
  var index=options?options.index:0,position=index,offsets=[],drag=null,suppressClick=false,frame=0,motion=0,enabled=true;
  var staffTextIndex=-1,staffTextTimer=0,staffTextTween=null;
  var mobile=window.matchMedia('(max-width:768px)');
  var reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
  function hideStaffText(){
    if(!staffNormal)return;
    window.clearTimeout(staffTextTimer);staffTextTimer=0;staffTextIndex=-1;
    if(staffTextTween){staffTextTween.kill();staffTextTween=null;}
    slides.forEach(function(slide,i){
      slide.classList.remove('is-staff-text-visible','is-staff-text-pop');
      var body=cards[i].querySelector('.hex-staff-body');
      if(body){['opacity','visibility','transform'].forEach(function(name){body.style.removeProperty(name);});}
    });
  }
  function syncStaffText(selected){
    if(!staffNormal)return;
    if(mobile.matches||drag&&(drag.moved||drag.staffTextMoved)){hideStaffText();return;}
    if(selected===undefined){
      if(motion)return;
      selected=index;
    }
    if(staffTextIndex===selected)return;
    hideStaffText();staffTextIndex=selected;
    staffTextTimer=window.setTimeout(function(){
      staffTextTimer=0;
      if(destroyed||mobile.matches||drag&&(drag.moved||drag.staffTextMoved)||selected!==staffTextIndex)return;
      var body=cards[selected].querySelector('.hex-staff-body');
      slides[selected].classList.add('is-staff-text-visible');
      if(!body||reduced.matches)return;
      if(window.gsap){
        /* 名前を消さず、入社年数・詳細と一緒に本文全体を拡大する。 */
        staffTextTween=window.gsap.fromTo(body,{scale:.8},{
          scale:1,duration:.4,ease:'back.out(1.7)',overwrite:'auto'
        });
      }else{
        slides[selected].classList.add('is-staff-text-pop');
      }
    },0);
  }
  function measureScrollCard(){
    if(!scrolling)return;
    if(tiktok){
      scrollCardWidth=getTiktokCardWidth(viewport.clientWidth);
    }else{
      // スライダー化前と同じ親幅・列数で、通常グリッドのカード幅を計測。
      var probe=document.createElement('div');
      probe.className=originalGridClass;
      probe.style.cssText=(originalStyle||'')+';position:absolute;visibility:hidden;pointer-events:none;';
      probe.style.width=grid.parentElement.clientWidth+'px';
      var card=document.createElement('div');card.className=cards[0].className;
      probe.appendChild(card);grid.parentElement.appendChild(probe);
      scrollCardWidth=mobile.matches?viewport.clientWidth:card.getBoundingClientRect().width;
      probe.remove();
    }
    // 小さいカード・少ない枚数でも画面端まで途切れないだけの循環列を用意。
    var required=Math.ceil((viewport.clientWidth+scrollCardWidth)/(scrollCardWidth+32))+2;
    var count=tiktok&&cards.length===1?1:Math.max(1,Math.ceil(required/cards.length))*cards.length;
    while(slides.length>count)slides.pop().remove();
    while(slides.length<count){
      var copy=slides[slides.length%cards.length].cloneNode(true);
      copy.removeAttribute('id');
      copy.classList.remove('is-scroll-hovered');
      copy.querySelectorAll('[id]').forEach(function(node){node.removeAttribute('id');});
      copy.querySelectorAll('a,button,input,select,textarea,[tabindex]').forEach(function(node){node.setAttribute('tabindex','-1');});
      viewport.appendChild(copy);slides.push(copy);
    }
  }
  var autoFrame=0,autoTime=0,autoVisible=!window.IntersectionObserver;
  var pageScrollTimer=0,lastPageY=window.scrollY;
  var hoverPoint=null,hoveredSlide=null;
  function updateScrollHover(){
    var hit=hoverPoint&&!pageScrollTimer&&!mobile.matches&&!reduced.matches
      ?document.elementFromPoint(hoverPoint.x,hoverPoint.y):null;
    var slide=hit&&hit.closest('.hex-card-carousel-slide');
    if(slide&&slide.parentElement!==viewport)slide=null;
    if(slide===hoveredSlide)return;
    if(hoveredSlide)hoveredSlide.classList.remove('is-scroll-hovered');
    hoveredSlide=slide;
    if(hoveredSlide)hoveredSlide.classList.add('is-scroll-hovered');
  }
  function trackScrollHover(event){
    if(event.pointerType==='touch')return;
    hoverPoint={x:event.clientX,y:event.clientY};
    updateScrollHover();
  }
  function stopAuto(){cancelAnimationFrame(autoFrame);autoFrame=0;autoTime=0;}
  function startAuto(){
    if(!scrolling||destroyed||!enabled||cards.length<2||reduced.matches||document.hidden||
      !autoVisible||pageScrollTimer||drag||motion||
      (grid.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))||autoFrame)return;
    autoFrame=requestAnimationFrame(function tick(now){
      autoFrame=0;
      if(destroyed)return;
      if(autoTime)position=(position+Math.min(64,now-autoTime)*.00012)%slides.length;
      autoTime=now;
      index=((Math.round(position)%cards.length)+cards.length)%cards.length;
      layout();
      startAuto();
    });
  }
  function autoFocus(){stopAuto();startAuto();}
  function autoBlur(event){if(!grid.contains(event.relatedTarget))requestAnimationFrame(startAuto);}
  function autoVisibility(){
    updateScrollHover();
    stopAuto();startAuto();
  }
  function onPageScroll(){
    var y=window.scrollY;
    if(y===lastPageY)return;
    lastPageY=y;
    if(!pageScrollTimer){
      stopAuto();
      grid.classList.add('is-page-scrolling');
    }
    // 入力が終わった後も続く慣性を、実際の縦位置が止まるまで待つ。
    window.clearTimeout(pageScrollTimer);
    pageScrollTimer=window.setTimeout(function(){
      pageScrollTimer=0;
      grid.classList.remove('is-page-scrolling');
      autoVisibility();
    },140);
  }
  if(scrolling){
    viewport.addEventListener('pointerenter',trackScrollHover,{passive:true});
    viewport.addEventListener('pointermove',trackScrollHover,{passive:true});
    viewport.addEventListener('pointerleave',function(){hoverPoint=null;updateScrollHover();});
    grid.addEventListener('focusin',autoFocus);grid.addEventListener('focusout',autoBlur);
    document.addEventListener('visibilitychange',autoVisibility);
    window.addEventListener('focus',autoVisibility);
    window.addEventListener('scroll',onPageScroll,{passive:true});
    if(reduced.addEventListener)reduced.addEventListener('change',autoVisibility);
  }
  var dots=document.createElement('div');
  dots.className='hex-card-carousel-dots';
  dots.setAttribute('role','group');
  dots.setAttribute('aria-label','表示するカードを選択');
  var dotButtons=cards.map(function(card,i){
    var button=document.createElement('button');
    button.type='button';
    button.className='hex-progress-dot';
    button.setAttribute('aria-label',(i+1)+'枚目のカードを表示');
    button.addEventListener('click',function(){
      // ドットの左右順に合わせる。左を選んだら戻り、右なら先へ進む。
      var nearest=Math.round(position);
      var current=((nearest%cards.length)+cards.length)%cards.length;
      settle(nearest+i-current,0);
    });
    dots.appendChild(button);
    return button;
  });
  function arrow(direction,label){
    var button=document.createElement('button');
    button.type='button';
    button.className='hex-card-carousel-arrow is-'+direction;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',function(){settle(Math.round(position)+(direction==='prev'?-1:1),0);});
    viewport.appendChild(button);
    return button;
  }
  var prev=arrow('prev','前のカードを表示');
  var next=arrow('next','次のカードを表示');
  var controls=document.createElement('div');
  controls.className='hex-card-carousel-controls';
  controls.appendChild(dots);
  grid.appendChild(controls);
  var status=document.createElement('span');
  status.className='hex-card-carousel-status';
  status.setAttribute('aria-live','polite');
  status.setAttribute('aria-atomic','true');
  if(scrolling)status.removeAttribute('aria-live');
  grid.appendChild(status);
  function syncMode(){
    if(destroyed)return;
    enabled=tiktok||staffNormal||scrolling||mobile.matches||cards.length>=5;
    window.cancelAnimationFrame(motion);motion=0;
    drag=null;
    grid.classList.remove('is-dragging');
    grid.classList.toggle('hex-card-carousel',enabled);
    grid.classList.toggle('hex-motion-auto-off',enabled||originalMotionOff);
    viewport.hidden=controls.hidden=dots.hidden=status.hidden=!enabled;
    if(mobile.matches&&!staffNormal){
      controls.insertBefore(prev,dots);
      controls.appendChild(next);
    }else{
      viewport.appendChild(prev);
      viewport.appendChild(next);
    }
    ['role','aria-label','aria-roledescription'].forEach(function(name,i){
      var value=enabled?['region','カードスライダー','カルーセル'][i]:
        [originalRole,originalLabel,originalDescription][i];
      if(value===null)grid.removeAttribute(name);
      else grid.setAttribute(name,value);
    });
    cards.forEach(function(card,i){
      if(enabled)slides[i].appendChild(card);
      else grid.insertBefore(card,viewport);
    });
    position=index;
    offsets=[];
    measureScrollCard();
    if(enabled)layout();
    startAuto();
  }
  function getTiktokCardWidth(width){
    return mobile.matches?Math.max(1,Math.min(width-32,360)):
      Math.min(width*.40,360,Math.max(180,(window.innerHeight-140)*9/16));
  }
  function layout(){
    frame=0;
    if(destroyed||!enabled)return;
    var width=viewport.clientWidth;
    if(!width)return;
    // CSSの:hoverはポインターが静止していると更新が遅れるため、横移動に合わせて取り直す。
    if(scrolling&&hoverPoint)updateScrollHover();
    /* スタッフPC：1200px以下は5枚、1600px以上は7枚。その間は滑らかに補間。 */
    var staffRatio=.40-.14*Math.max(0,Math.min(1,(window.innerWidth-1200)/400));
    var cardWidth=scrolling&&scrollCardWidth?scrollCardWidth:mobile.matches?width:width*(staffNormal?staffRatio:.40);
    if(tiktok&&!scrolling)cardWidth=getTiktokCardWidth(width);
    var step=mobile.matches?width+32:cardWidth*.82;
    grid.style.setProperty('--hex-carousel-card-width',cardWidth+'px');
    var mainStaffPhoto=staffNormal&&!mobile.matches?cards[index].querySelector('.hex-staff-photo'):null;
    var mainStaffPhotoHeight=mainStaffPhoto?mainStaffPhoto.offsetHeight:0;
    var height=0;
    slides.forEach(function(slide,i){
      var loopCount=scrolling?slides.length:cards.length;
      var offset=((i-position)%loopCount+loopCount)%loopCount;
      if(offset>loopCount/2)offset-=loopCount;
      // 折り返すカードを中央の上を横切らせない。
      var firstLayout=offsets[i]===undefined;
      var wraps=!firstLayout&&Math.abs(offset-offsets[i])>1;
      slide.style.transition=(scrolling||wraps||motion||drag||(tiktok&&firstLayout))?'none':'';
      var x=uniformCards?offset*(cardWidth+32):mobile.matches?offset*step:
        Math.sign(offset)*cardWidth*(Math.abs(offset)<=1?Math.abs(offset)*.82:
          .82+(Math.abs(offset)-1)*.64);
      slide.style.setProperty('--hex-carousel-x',x+'px');
      var scale=uniformCards||mobile.matches?1:1-.42*Math.min(1,Math.abs(offset));
      slide.style.setProperty('--hex-carousel-scale',String(scale));
      if(staffNormal&&!mobile.matches){
        slide.style.setProperty('--hex-staff-text-scale',String(1/scale));
      }
      if(mainStaffPhoto){
        var sidePhoto=cards[i].querySelector('.hex-staff-photo');
        var photoOffset=sidePhoto?(mainStaffPhotoHeight-sidePhoto.offsetHeight*scale)/2:0;
        slide.style.setProperty('--hex-staff-photo-offset',photoOffset+'px');
      }
      slide.style.zIndex=String(10-Math.round(Math.abs(offset)));
      slide.classList.toggle('is-active',Math.abs(offset)<.5);
      // PCは見切れたカードも表示し、画面外の余裕を越えてから非表示にする。
      // 固定の「2枚分」で消すと、端へ入る途中でopacityの復帰が遅れる。
      var outside=mobile.matches?Math.abs(offset)>2:
        Math.abs(x)-cardWidth*(uniformCards?.5:.29)>width/2+cardWidth*.25;
      slide.classList.toggle('is-outside',outside);
      slide.inert=!scrolling&&i!==index;
      slide.setAttribute('aria-hidden',String(scrolling?i>=cards.length:i!==index));
      height=Math.max(height,slide.offsetHeight);
      offsets[i]=offset;
    });
    var viewportHeight=height+(mobile.matches?0:40);
    viewport.style.height=viewportHeight+'px';
    if(staffNormal){
      var photo=cards[index].querySelector('.hex-staff-photo');
      if(photo){
        /* 本文の高さに依存せず画像中央へ。PCだけ上端20pxの余白を加える。 */
        var arrowTop=(mobile.matches?0:20)+photo.offsetTop+photo.offsetHeight/2;
        prev.style.top=next.style.top=arrowTop+'px';
      }else{
        prev.style.removeProperty('top');next.style.removeProperty('top');
      }
    }
    dotButtons.forEach(function(button,i){
      button.setAttribute('aria-current',String(i===index));
      button.classList.toggle('is-current',i===index);
      button.classList.toggle('is-passed',i<index);
    });
    prev.hidden=next.hidden=dots.hidden=cards.length<2;
    controls.hidden=cards.length<2;
    status.textContent=(index+1)+' / '+cards.length;
    syncStaffText();
  }
  function show(value,settled){
    window.cancelAnimationFrame(motion);motion=0;
    var old=index;
    index=((value%cards.length)+cards.length)%cards.length;
    position=index;
    if((!tiktok||old!==index)&&slides[old].contains(document.activeElement))next.focus({preventScroll:true});
    layout();
    if(settled&&options&&options.onSettled)options.onSettled(index);
  }
  viewport.addEventListener('keydown',function(event){
    if(scrolling)return;
    if(event.target.matches('input,textarea,select,[contenteditable]'))return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();settle(Math.round(position)+(event.key==='ArrowLeft'?-1:1),0);
    }
  });
  viewport.addEventListener('dragstart',function(event){event.preventDefault();});
  function startDrag(id,x,y,touch){
    suppressClick=false;
    if(scrolling)stopAuto();
    var interrupted=!!motion;
    window.cancelAnimationFrame(motion);motion=0;
    drag={id:id,x:x,y:y,dx:0,moved:false,touch:touch,
      start:position,interrupted:interrupted,samples:[{x:x,time:performance.now()}]};
  }
  function moveDrag(x,y,event){
    if(!drag)return;
    drag.dx=x-drag.x;
    /* 押下だけでは消さず、PCスタッフを横へ動かしてから詳細を隠す。 */
    if(staffNormal&&!mobile.matches&&drag.dx!==0&&!drag.staffTextMoved){
      drag.staffTextMoved=true;
      hideStaffText();
    }
    if(!drag.moved){
      var dx=Math.abs(drag.dx),dy=Math.abs(y-drag.y);
      if(drag.touch){
        // Allow a diagonal finger path; release only a clearly vertical gesture.
        if(dy>=8&&dy>dx*1.5){var touchInterrupted=drag.interrupted;drag=null;show(Math.round(position),touchInterrupted);return;}
        if(dx<4||dy>dx*1.5)return;
      }else{
        if(dy>dx&&dy>8){var pointerInterrupted=drag.interrupted;drag=null;show(Math.round(position),pointerInterrupted);return;}
        if(dx<(tiktok?4:8))return;
      }
      drag.moved=true;
      if(options&&options.onMoveStart)options.onMoveStart();
      if(!drag.touch)viewport.setPointerCapture(event.pointerId);
      grid.classList.add('is-dragging');
    }
    if(event.cancelable)event.preventDefault();
    var now=performance.now();
    drag.samples.push({x:x,time:now});
    drag.samples=drag.samples.filter(function(sample){return now-sample.time<=120;});
    var travel=drag.dx/dragStep();
    if(mobile.matches&&!scrolling)travel=Math.max(-1,Math.min(1,travel));
    position=drag.start-travel;
    layout();
  }
  function isDragControl(target){
    var button=target.closest('button');
    return button&&!(tiktok&&button.classList.contains('hex-tiktok-poster'));
  }
  viewport.addEventListener('pointerdown',function(event){
    if(mobile.matches&&event.pointerType==='touch')return;
    if(!enabled||!event.isPrimary||event.button!==0||cards.length<2||isDragControl(event.target))return;
    startDrag(event.pointerId,event.clientX,event.clientY,false);
  });
  viewport.addEventListener('pointermove',function(event){
    if(!drag||drag.touch||event.pointerId!==drag.id)return;
    moveDrag(event.clientX,event.clientY,event);
  });
  // Safari needs a non-passive touchmove to cancel native vertical panning once
  // horizontal intent is established. Pointer capture alone cannot do this.
  viewport.addEventListener('touchstart',function(event){
    if(!mobile.matches||!enabled||cards.length<2||event.touches.length!==1||isDragControl(event.target))return;
    var touch=event.touches[0];
    startDrag(touch.identifier,touch.clientX,touch.clientY,true);
  },{passive:true});
  viewport.addEventListener('touchmove',function(event){
    if(!drag||!drag.touch)return;
    if(event.touches.length!==1){finishTouch(event);return;}
    var touch=event.touches[0];
    if(touch.identifier===drag.id)moveDrag(touch.clientX,touch.clientY,event);
  },{passive:false,capture:true});
  function finishTouch(event){
    if(!drag||!drag.touch)return;
    if(event.type==='touchend'&&!Array.from(event.changedTouches).some(function(t){return t.identifier===drag.id;}))return;
    endDrag({pointerId:drag.id,type:event.type==='touchend'?'pointerup':'pointercancel'});
  }
  viewport.addEventListener('touchend',finishTouch,{passive:true});
  viewport.addEventListener('touchcancel',finishTouch,{passive:true});
  function dragStep(){
    if(scrolling)return (scrollCardWidth||viewport.clientWidth*.40)+32;
    if(tiktok)return getTiktokCardWidth(viewport.clientWidth)+32;
    return mobile.matches?viewport.clientWidth+32:viewport.clientWidth*.40*.82;
  }
  function settle(target,velocity){
    hideStaffText();
    if(options&&options.onMoveStart)options.onMoveStart();
    window.cancelAnimationFrame(motion);motion=0;
    var start=position,startTime=performance.now();
    var duration=reduced.matches?0:mobile.matches?280:Math.min(1100,500+Math.abs(velocity)*160+
      Math.max(0,Math.abs(target-start)-1)*120);
    function tick(now){
      var progress=duration?Math.min(1,(now-startTime)/duration):1;
      // 速く進み始め、摩擦でゆっくり止まる。最後は必ず中央に揃える。
      var easing=mobile.matches?progress*progress*(3-2*progress):1-Math.pow(1-progress,3);
      position=start+(target-start)*easing;
      layout();
      /* スタッフPCの本文は、停止の約300ms前からポン表示を開始する。 */
      if(staffNormal&&!mobile.matches&&duration*(1-progress)<=300){
        syncStaffText(((target%cards.length)+cards.length)%cards.length);
      }
      if(progress<1)motion=window.requestAnimationFrame(tick);
      else{motion=0;show(target,true);}
    }
    motion=window.requestAnimationFrame(tick);
  }
  function settleScroll(velocity){
    var last=performance.now(),started=last;
    if(reduced.matches||Math.abs(velocity)<.02){startAuto();return;}
    function tick(now){
      var elapsed=Math.max(0,Math.min(64,now-last));last=now;
      var decay=Math.exp(-elapsed/220);
      position-=velocity*220*(1-decay)/dragStep();
      position=((position%slides.length)+slides.length)%slides.length;
      velocity*=decay;
      layout();
      if(Math.abs(velocity)>.02&&now-started<1600){motion=requestAnimationFrame(tick);}
      else{motion=0;startAuto();}
    }
    motion=requestAnimationFrame(tick);
  }
  function endDrag(event){
    if(!drag||event.pointerId!==drag.id)return;
    if(drag.touch&&event.pointerType==='touch')return;
    var gesture=drag;drag=null;
    if(!gesture.touch&&viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
    grid.classList.remove('is-dragging');
    grid.style.setProperty('--hex-carousel-drag','0px');
    if(scrolling){
      // 離す直前の速度で減速し、中央へスナップせず自動送りへ戻す。
      position=((position%slides.length)+slides.length)%slides.length;
      var scrollVelocity=0;
      if(gesture.moved){
        suppressClick=true;
        window.setTimeout(function(){suppressClick=false;},0);
        var scrollFirst=gesture.samples[0],scrollLast=gesture.samples[gesture.samples.length-1];
        if(event.type==='pointerup'&&performance.now()-scrollLast.time<100&&scrollLast.time>scrollFirst.time){
          scrollVelocity=(scrollLast.x-scrollFirst.x)/(scrollLast.time-scrollFirst.time);
          scrollVelocity=Math.max(-3,Math.min(3,scrollVelocity));
        }
      }
      layout();settleScroll(scrollVelocity);
      return;
    }
    if(gesture.moved){
      suppressClick=true;
      var first=gesture.samples[0],last=gesture.samples[gesture.samples.length-1];
      var velocity=performance.now()-last.time<100&&last.time>first.time?
        (last.x-first.x)/(last.time-first.time):0;
      velocity=Math.max(-3,Math.min(3,velocity));
      var target;
      if(mobile.matches){
        // SPは速度による送りを行わず、距離だけで隣の1枚へ切り替える。
        velocity=0;
        target=Math.round(gesture.start);
        if(event.type==='pointerup'&&Math.abs(gesture.dx)>=40){
          target+=gesture.dx<0?1:-1;
        }
      }else{
        var projected=position-(reduced.matches?0:velocity*240/dragStep());
        target=event.type==='pointerup'?Math.round(projected):Math.round(position);
        target=Math.max(Math.round(position)-3,Math.min(Math.round(position)+3,target));
      }
      settle(target,velocity);
      window.setTimeout(function(){suppressClick=false;},0);
    }else show(Math.round(position),gesture.interrupted);
  }
  viewport.addEventListener('pointerup',endDrag);
  viewport.addEventListener('pointercancel',endDrag);
  viewport.addEventListener('lostpointercapture',function(event){
    // タッチ開始要素からviewportへキャプチャを移した際のイベントは無視する。
    if(event.target===viewport)endDrag(event);
  });
  viewport.addEventListener('click',function(event){
    if(suppressClick){event.preventDefault();event.stopPropagation();}
  },true);
  function requestLayout(){
    if(!destroyed&&!frame)frame=window.requestAnimationFrame(function(){measureScrollCard();layout();});
  }
  if(window.ResizeObserver){
    var observer=new ResizeObserver(requestLayout);
    observer.observe(viewport);
    cards.forEach(function(card){observer.observe(card);});
  }
  if(tiktok||!window.ResizeObserver)window.addEventListener('resize',requestLayout);
  if(mobile.addEventListener)mobile.addEventListener('change',syncMode);
  else mobile.addListener(syncMode);
  viewport.addEventListener('load',requestLayout,true);
  var autoObserver=null;
  if(scrolling&&window.IntersectionObserver){
    autoObserver=new IntersectionObserver(function(changes){
      autoVisible=changes[0].isIntersecting;stopAuto();startAuto();
    });
    autoObserver.observe(viewport);
  }
  syncMode();
  return function(){
    destroyed=true;
    hideStaffText();
    stopAuto();
    if(autoObserver)autoObserver.disconnect();
    grid.removeEventListener('focusin',autoFocus);grid.removeEventListener('focusout',autoBlur);
    document.removeEventListener('visibilitychange',autoVisibility);
    window.removeEventListener('focus',autoVisibility);
    window.removeEventListener('scroll',onPageScroll);
    window.clearTimeout(pageScrollTimer);
    if(reduced.removeEventListener)reduced.removeEventListener('change',autoVisibility);
    cancelAnimationFrame(frame);cancelAnimationFrame(motion);
    if(observer)observer.disconnect();
    window.removeEventListener('resize',requestLayout);
    if(mobile.removeEventListener)mobile.removeEventListener('change',syncMode);
    else mobile.removeListener(syncMode);
    cards.forEach(function(card){grid.insertBefore(card,viewport);});
    viewport.remove();controls.remove();status.remove();
    grid.classList.remove('hex-card-carousel','hex-card-carousel-scroll','is-dragging','is-page-scrolling');
    grid.classList.toggle('hex-motion-auto-off',originalMotionOff);
    ['role','aria-label','aria-roledescription'].forEach(function(name,i){
      var value=[originalRole,originalLabel,originalDescription][i];
      if(value===null)grid.removeAttribute(name);else grid.setAttribute(name,value);
    });
    if(originalStyle===null)grid.removeAttribute('style');else grid.setAttribute('style',originalStyle);
    delete grid.dataset.slider;
  };
}

/* 専用カード2列：カード内タイトルの見出しを画像へ重ねる。 */
function setupAudienceGrid(grid){
    if(!grid.classList.contains('hex-audience-grid'))return;
    if(grid.dataset.hexAudienceReady==='1'){return;}
    var cards=Array.prototype.filter.call(grid.children,function(child){
      return child.classList.contains('hex-card');
    });
    if(cards.length!==2){return;}
    var titles=cards.map(function(card){
      return card.querySelector('.hex-card-title h2.hex-top-title');
    });
    if(!titles[0]||!titles[1]||cards.some(function(card){return !card.querySelector('.hex-card-image');})){return;}
    cards.forEach(function(card,index){
      var item=document.createElement('div');
      item.className='hex-audience-item';
      grid.insertBefore(item,card);
      titles[index].classList.add('hex-audience-card-title','hex-motion-auto-off');
      item.appendChild(card);
      var image=card.querySelector('.hex-card-image');
      image.appendChild(titles[index]);
    });
    grid.dataset.hexAudienceReady='1';
}

/* =======================================
   Q&A記事アイコンをファイル記事から取得
======================================= */
hexReady(function(){
  document.querySelectorAll(
    '.kb_qanda_content .q_icon,' +
    '.kb_qanda_content .a_icon'
  ).forEach(function(element){
    var path=getComputedStyle(element)
      .getPropertyValue('--hex-bg-path')
      .trim()
      .replace(/^["']|["']$/g,'');

    if(!path)return;

    element.style.backgroundImage=
      'url("' + location.origin + path + '")';
  });
});

/* =======================================
   お知らせ・ブログ共通リスト整形
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var items=document.querySelectorAll('.gc_auto_frame_post_index_home_box_contents_cell_text_list,.gc_auto_frame_post_index_box_contents_cell_text_list');
    Array.prototype.forEach.call(items,function(item){
      // CMSの直接location変更を通常リンクへ変換し、共通のページ遷移へ接続。
      var jump=(item.getAttribute('onclick')||'').match(/^\s*gc_click_page_jump\(\s*['"]([\w-]+)['"]\s*,\s*['"]([\w-]+)['"]\s*,\s*(\d+)\s*\)\s*;?\s*$/);
      if(jump){
        var preview=document.getElementById('gc_index_url');
        var published=document.getElementById('gc_index_url_publish');
        var isPreview=preview&&preview.value.indexOf('ajax_gethtml_site_from_db.php')!==-1;
        var base=isPreview?preview.value.split('&')[0]:published&&published.value;
        if(base){
          var articleUrl=new URL(base,location.href);
          articleUrl.searchParams.set(isPreview?'shortname':'p',jump[1]);
          articleUrl.searchParams.set(isPreview?'page_type':'k',jump[2]);
          if(Number(jump[3])>0)articleUrl.searchParams.set(isPreview?'id':'v',jump[3]);
          var articleLink=document.createElement('a');
          Array.from(item.attributes).forEach(function(attr){
            if(attr.name!=='onclick')articleLink.setAttribute(attr.name,attr.value);
          });
          articleLink.href=articleUrl.href;
          articleLink.dataset.hexPageTransition='true';
          while(item.firstChild)articleLink.appendChild(item.firstChild);
          item.replaceWith(articleLink);item=articleLink;
        }
      }else if(item.matches('a[href]')){
        item.dataset.hexPageTransition='true';
      }
      var date=item.querySelector('.gc_auto_frame_post_index_home_box_contents_cell_date_list,.gc_auto_frame_post_index_box_contents_cell_date_list');
      var caption=item.querySelector('.gc_auto_frame_post_index_home_box_contents_cell_caption_list,.gc_auto_frame_post_index_box_contents_cell_caption_list');
      if(caption){
        caption.textContent=caption.textContent.replace(/【(?:スタッフブログ|重要なお知らせ)】[ \u00A0　]*/g,'');
      }
      hexFormatArticleDate(date);
      if(!item.querySelector('.hex-news-arrow')){
        var arrow=document.createElement('span');
        var icon=document.createElement('i');
        arrow.className='hex-news-arrow';
        icon.className='fa-solid fa-arrow-right';
        arrow.appendChild(icon);
        item.appendChild(arrow);
      }
    });
    document.body.classList.add('hex-news-list-ready');
  },100);
});

/* =======================================
   トップ お知らせセクション
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var newsSection=document.getElementById(HOME_SECTIONS.NEWS_SECTION);
    var news=document.getElementById(HOME_SECTIONS.NEWS);
    var blog=document.getElementById(HOME_SECTIONS.BLOG);
    if(!newsSection||!news||!blog)return;

    var start=newsSection.querySelector('.hex-news-start');
    var end=newsSection.querySelector('.hex-news-end');
    var tabsArea=newsSection.querySelector('.hex-news-tabs');
    var listArea=newsSection.querySelector('.hex-news-list');
    var buttonArea=newsSection.querySelector('.hex-news-button');
    if(!start||!end||!tabsArea||!listArea||!buttonArea)return;
    if(newsSection.classList.contains('hex-home-news-ready'))return;

    newsSection.classList.add('hex-home-news-section','hex-home-news-ready');
    tabsArea.classList.add('hex-home-news-tabs-area');
    listArea.classList.add('hex-home-news-list');
    buttonArea.classList.add('hex-home-news-button');

    [start,end].forEach(function(el){
      el.style.display='none';
    });

    while(listArea.firstChild){
      listArea.removeChild(listArea.firstChild);
    }

    [
      start,
      newsSection.querySelector('.hex-news-title'),
      tabsArea,
      listArea,
      buttonArea,
      end
    ].forEach(function(el){
      if(el){
        hexRemoveNewsOuterBr(el);
      }
    });

    while(tabsArea.firstChild){
      tabsArea.removeChild(tabsArea.firstChild);
    }

    var tabs=document.createElement('div');
    var tabNews=document.createElement('button');
    var tabBlog=document.createElement('button');

    tabs.className='hex-home-news-tabs';
    tabNews.type='button';
    tabBlog.type='button';
    tabNews.className='hex-home-news-tab is-active';
    tabBlog.className='hex-home-news-tab';
    tabNews.textContent='重要なお知らせ';
    tabBlog.textContent='スタッフブログ';
    tabNews.dataset.target='news';
    tabBlog.dataset.target='blog';

    tabs.appendChild(tabNews);
    tabs.appendChild(tabBlog);
    tabsArea.appendChild(tabs);

    listArea.appendChild(news);
    listArea.appendChild(blog);

    var newsButtons=news.querySelectorAll('.post_index_home_contents .bg_button,.bg_button');
    var blogButtons=blog.querySelectorAll('.post_index_home_contents .bg_button,.bg_button');

    Array.prototype.forEach.call(newsButtons,function(btn){
      btn.style.display='none';
    });
    Array.prototype.forEach.call(blogButtons,function(btn){
      btn.style.display='none';
    });

    news.classList.add('hex-home-news-panel','is-active');
    blog.classList.add('hex-home-news-panel');
    blog.style.display='none';

    /* HOPWEB標準フェードを外し、GSAPの項目別フェードへ統一 */
    hexDisableHomeNewsLegacyMotion(news);
    hexDisableHomeNewsLegacyMotion(blog);

    hexHomeNewsUpdateButton(buttonArea,'information','information');

    tabNews.addEventListener('click',function(){
      hexHomeNewsSwitch(news,blog,tabNews,tabBlog,buttonArea,'information','information');
    });

    tabBlog.addEventListener('click',function(){
      hexHomeNewsSwitch(blog,news,tabBlog,tabNews,buttonArea,'staffblog','staffblog');
    });
  },100);
});

function hexRemoveNewsOuterBr(el){
  var next=el.nextSibling;
  while(next){
    var current=next;
    next=next.nextSibling;
    if(current.nodeType===1&&current.tagName==='BR'){
      current.remove();
      continue;
    }
    if(current.nodeType===3&&!current.textContent.trim()){
      continue;
    }
    break;
  }
}

function hexHomeNewsSwitch(showPanel,hidePanel,activeTab,inactiveTab,buttonArea,shortname,pagetype){
  showPanel.style.display='block';
  hidePanel.style.display='none';
  showPanel.classList.add('is-active');
  hidePanel.classList.remove('is-active');
  activeTab.classList.add('is-active');
  inactiveTab.classList.remove('is-active');
  hexHomeNewsUpdateButton(buttonArea,shortname,pagetype);

  /* 非表示だったパネルは、表示後にそのパネルだけ1回登録する */
  window.requestAnimationFrame(function(){
    if(typeof window.hexRefreshMotion==='function'){
      window.hexRefreshMotion(showPanel);
    }else if(
      window.hexMotion&&
      typeof window.hexMotion.refreshLayout==='function'
    ){
      window.hexMotion.refreshLayout();
    }
  });
}

function hexDisableHomeNewsLegacyMotion(panel){
  if(!panel)return;

  panel.querySelectorAll(
    '.bg_animation_pc,'+
    '.bg_animation_smp,'+
    '.add_animation_fadein_fadein_pc,'+
    '.animation_fadein_fadein_pc,'+
    '.add_animation_fadein_fadein_smp,'+
    '.animation_fadein_fadein_smp'
  ).forEach(function(target){
    target.classList.remove(
      'bg_animation_pc',
      'bg_animation_smp',
      'add_animation_fadein_fadein_pc',
      'animation_fadein_fadein_pc',
      'add_animation_fadein_fadein_smp',
      'animation_fadein_fadein_smp'
    );
  });
}

function hexHomeNewsUpdateButton(buttonArea,shortname,pagetype){
  var view=buttonArea.querySelector('.hex-button-view,.hex-link-view');
  if(!view)return;
  var isButton=view.classList.contains('hex-button-view');

  view.dataset.shortname=shortname;
  view.dataset.pagetype=pagetype;

  var url=window.hexBuildUrl(view);
  if(!url)return;

  var wrap=buttonArea.querySelector('.hex-home-news-link-wrap,.hex-button-wrap,.hex-link-wrap');
  var link=null;
  var title=null;
  var iconSpan=null;
  var icon=null;

  if(!wrap){
    wrap=document.createElement('div');
    link=document.createElement('a');
    title=document.createElement('span');
    iconSpan=document.createElement('span');
    icon=document.createElement('i');

    wrap.className=(isButton?'hex-button-wrap':'hex-link-wrap')+' hex-align-'+(view.dataset.align||'center')+' hex-home-news-link-wrap';
    link.className=(isButton?'hex-btn-main':'hex-link')+' '+(view.dataset.style||'light');
    title.className=isButton?'hex-btn-main-title':'hex-link-title';
    iconSpan.className=isButton?'hex-btn-main-icon':'hex-link-icon';
    icon.className=window.hexIconClass(view.dataset.type||'internal');

    iconSpan.appendChild(icon);
    link.appendChild(title);
    link.appendChild(iconSpan);
    wrap.appendChild(link);
    buttonArea.insertBefore(wrap,view);
    view.style.display='none';
  }else{
    link=wrap.querySelector('a');
    title=wrap.querySelector('.hex-btn-main-title,.hex-link-title');
  }

  view.style.display='none';
  if(isButton){
    wrap.style.width=view.dataset.width||'100%';
  }

  if(link){
    if(!isButton)link.style.width=view.dataset.width||'100%';
    link.href=url;
    link.dataset.hexPageTransition=(view.dataset.type||'internal')==='internal'?'true':'false';
    window.hexSetExternal(link,view.dataset.type||'internal');
  }

  if(title){
    title.textContent=view.dataset.title||'一覧を見る';
  }

  /* 遅延生成されたボタンにも共通の背景色を設定し、斜線の透けを防ぐ。 */
  if(isButton&&typeof window.hexSyncButtonSurfaces==='function'){
    window.hexSyncButtonSurfaces(buttonArea);
  }
}

/* =======================================
   PCヘッダー 電話情報・営業日カレンダーモーダル
======================================= */
hexLoad(function(){
  /* ---------------------------------------
     PCヘッダーへ電話情報とボタンを追加
  --------------------------------------- */
  var pcMenu=document.querySelector(
    '.bg_pc_menu .pc_menu'
  );

  if(
    pcMenu&&
    !pcMenu.querySelector('.hex-header-info')
  ){
    var headerInfo=document.createElement('div');

    headerInfo.className='hex-header-info';

    headerInfo.innerHTML=`
      <div class="hex-header-tel">
        <a href="tel:0762404200"
           class="hex-header-tel-link"
           aria-label="076-240-4200へ電話">
          <i class="fa-solid fa-phone"></i>
          <span>076-240-4200</span>
        </a>
        <span class="hex-header-hours">
          9:00〜18:00(日曜・祝日休)
        </span>
      </div>
      <button class="hex-calendar-open"
              type="button"
              aria-label="営業日カレンダーを開く"
              aria-haspopup="dialog"
              aria-expanded="false">
        <i class="fa-regular fa-calendar-check"
           aria-hidden="true"></i>
      </button>
    `;

    pcMenu.appendChild(headerInfo);
  }

  /* ---------------------------------------
     カレンダーモーダル
  --------------------------------------- */
  var calendarSection=document.querySelector(
    '.hex-calendar-section'
  );

  if(!calendarSection)return;

  var existingModal=document.querySelector(
    '.hex-calendar-modal'
  );

  if(existingModal)return;

  var modal=document.createElement('div');
  var dialog=document.createElement('div');
  var modalBody=document.createElement('div');
  var closeButton=document.createElement('button');
  var lastFocusedElement=null;
  var calendarTitleWrap;

  function prepareCalendarModalTitle(){
    var title=calendarSection.querySelector('.hex-top-title[data-en]');
    var english;
    var wrap;

    if(calendarTitleWrap||!title){return;}
    english=(title.getAttribute('data-en')||'').trim();
    if(!english){return;}

    var subtitle=document.createElement('span');
    subtitle.className='hex-top-title-sub';
    Array.prototype.slice.call(title.childNodes).forEach(function(node){
      if(node.nodeType===3&&(node.textContent||'').trim()){
        subtitle.appendChild(node);
      }
    });
    if(subtitle.childNodes.length){
      title.insertBefore(subtitle,title.firstChild);
    }
    wrap=document.createElement('span');
    wrap.className='hex-top-title-en';
    wrap.setAttribute('aria-hidden','true');
    Array.from(english).forEach(function(character){
      var span=document.createElement('span');
      span.className='hex-top-title-char';
      span.textContent=character===' '?'\u00a0':character;
      wrap.appendChild(span);
    });
    title.classList.add('has-hex-title-roll');
    title.appendChild(wrap);
    if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(wrap);
    calendarTitleWrap=wrap;
  }

  /* モーダル背景 */
  modal.className='hex-calendar-modal';
  modal.setAttribute('aria-hidden','true');

  /* ダイアログ本体 */
  dialog.className='hex-calendar-modal-dialog';

  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.setAttribute(
    'aria-label',
    '営業日カレンダー'
  );

  /* 閉じるボタン */
  closeButton.className='hex-calendar-modal-close';
  closeButton.type='button';

  closeButton.setAttribute(
    'aria-label',
    '営業日カレンダーを閉じる'
  );

  closeButton.innerHTML=`
    <i class="fa-solid fa-xmark"
       aria-hidden="true"></i>
  `;

  /* カレンダー格納部分 */
  modalBody.className='hex-calendar-modal-body';

  dialog.appendChild(closeButton);
  dialog.appendChild(modalBody);
  modal.appendChild(dialog);
  document.body.appendChild(modal);

  /* ---------------------------------------
    カレンダー生成完了後に元の位置で非表示
  --------------------------------------- */
  var calendarArea=document.querySelector(
    '#hex-calendar-area'
  );

  function hideGeneratedCalendarSection(){
    if(
      calendarArea&&
      (
        calendarArea.classList.contains(
          'hex-calendar-ready'
        )||
        calendarArea.querySelector('.hex-calendar')
      )
    ){
      calendarSection.classList.add(
        'is-calendar-generated'
      );

      return true;
    }

    return false;
  }

  /* すでに生成済みか確認 */
  if(
    calendarArea&&
    !hideGeneratedCalendarSection()
  ){
    var calendarObserver=
      new MutationObserver(function(){

        if(hideGeneratedCalendarSection()){
          calendarObserver.disconnect();
        }

      });

    calendarObserver.observe(
      calendarArea,
      {
        childList:true,
        subtree:true,
        attributes:true,
        attributeFilter:['class']
      }
    );
  }

  /* ---------------------------------------
     モーダルを開く
  --------------------------------------- */
  function openCalendarModal(openButton){
    lastFocusedElement=
      openButton||
      document.activeElement;

    /*
     * 読込み時点では移動しない。
     * 既存のカレンダーJSが生成を終えたあと、
     * 初めて開くタイミングでセクション全体を移動する。
     */
    if(!modalBody.contains(calendarSection)){
      modalBody.appendChild(calendarSection);
    }

    prepareCalendarModalTitle();

    modal.classList.add('is-open');
    if(calendarTitleWrap&&window.hexPlayCalendarTitle)window.hexPlayCalendarTitle(calendarTitleWrap);
    modal.setAttribute('aria-hidden','false');

    document.documentElement.classList.add(
      'hex-calendar-modal-open'
    );

    document.body.classList.add(
      'hex-calendar-modal-open'
    );

    document
      .querySelectorAll('.hex-calendar-open')
      .forEach(function(button){
        button.setAttribute(
          'aria-expanded',
          'true'
        );
      });

    closeButton.focus();
  }

  /* ---------------------------------------
     モーダルを閉じる
  --------------------------------------- */
  function closeCalendarModal(){
    if(!modal.classList.contains('is-open')){
      return;
    }

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden','true');

    document.documentElement.classList.remove(
      'hex-calendar-modal-open'
    );

    document.body.classList.remove(
      'hex-calendar-modal-open'
    );

    document
      .querySelectorAll('.hex-calendar-open')
      .forEach(function(button){
        button.setAttribute(
          'aria-expanded',
          'false'
        );
      });

    if(
      lastFocusedElement&&
      typeof lastFocusedElement.focus==='function'
    ){
      lastFocusedElement.focus();
    }
  }

  /* ---------------------------------------
     クリック操作
  --------------------------------------- */
  document.addEventListener('click',function(event){
    var openButton=event.target.closest(
      '.hex-calendar-open'
    );

    if(openButton){
      event.preventDefault();
      openCalendarModal(openButton);

      return;
    }

    var closeTarget=event.target.closest(
      '.hex-calendar-modal-close'
    );

    if(closeTarget){
      event.preventDefault();
      closeCalendarModal();

      return;
    }

    /*
     * 白いダイアログの外側を押した場合だけ閉じる
     */
    if(event.target===modal){
      closeCalendarModal();
    }
  });

  /* ---------------------------------------
     キーボード操作
  --------------------------------------- */
  document.addEventListener('keydown',function(event){
    if(!modal.classList.contains('is-open')){
      return;
    }

    /* Escキーで閉じる */
    if(event.key==='Escape'){
      event.preventDefault();
      closeCalendarModal();

      return;
    }

    /* モーダル外へフォーカスが出ないようにする */
    if(event.key==='Tab'){
      var focusableElements=dialog.querySelectorAll(
        'button:not([disabled]),'+
        'a[href],'+
        'input:not([disabled]),'+
        'select:not([disabled]),'+
        'textarea:not([disabled]),'+
        '[tabindex]:not([tabindex="-1"])'
      );

      if(!focusableElements.length)return;

      var firstElement=focusableElements[0];
      var lastElement=
        focusableElements[
          focusableElements.length-1
        ];

      if(
        event.shiftKey&&
        document.activeElement===firstElement
      ){
        event.preventDefault();
        lastElement.focus();
      }
      else if(
        !event.shiftKey&&
        document.activeElement===lastElement
      ){
        event.preventDefault();
        firstElement.focus();
      }
    }
  });
});

/* =======================================
   透明動画埋め込み共通処理
======================================= */
function hexInitAlphaVideo(root){

  var video=root.querySelector('video');
  var canvas=root.querySelector('canvas');

  if(!video||!canvas)return;
  if(root.dataset.alphaInitialized==='true')return;

  root.dataset.alphaInitialized='true';

  var src=video.dataset.src;

  if(src&&!video.getAttribute('src')){
    video.src=src;
  }

  var gl=canvas.getContext('webgl',{
    alpha:true,
    premultipliedAlpha:true,
    antialias:false,
    preserveDrawingBuffer:false
  });

  if(!gl){
    console.warn('WebGL is not supported.');
    return;
  }

  var vertexShaderSource=
    'attribute vec2 aPosition;'+
    'attribute vec2 aUV;'+
    'varying vec2 vUV;'+
    'void main(){'+
      'gl_Position=vec4(aPosition,0.0,1.0);'+
      'vUV=aUV;'+
    '}';

  var fragmentShaderSource=
    'precision mediump float;'+
    'uniform sampler2D uTex;'+
    'varying vec2 vUV;'+
    'void main(){'+
      'vec2 colorUV=vec2(vUV.x,0.5+vUV.y*0.5);'+
      'vec2 alphaUV=vec2(vUV.x,vUV.y*0.5);'+
      'vec3 rgb=texture2D(uTex,colorUV).rgb;'+
      'float a=texture2D(uTex,alphaUV).r;'+
      'gl_FragColor=vec4(rgb*a,a);'+
    '}';

  function createShader(type,source){
    var shader=gl.createShader(type);

    gl.shaderSource(shader,source);
    gl.compileShader(shader);

    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      console.error(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  var vertexShader=createShader(
    gl.VERTEX_SHADER,
    vertexShaderSource
  );

  var fragmentShader=createShader(
    gl.FRAGMENT_SHADER,
    fragmentShaderSource
  );

  if(!vertexShader||!fragmentShader)return;

  var program=gl.createProgram();

  gl.attachShader(program,vertexShader);
  gl.attachShader(program,fragmentShader);
  gl.linkProgram(program);

  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    console.error(gl.getProgramInfoLog(program));
    return;
  }

  gl.useProgram(program);

  var positions=new Float32Array([
    -1,-1,
     1,-1,
    -1, 1,
    -1, 1,
     1,-1,
     1, 1
  ]);

  var uvs=new Float32Array([
    0,0,
    1,0,
    0,1,
    0,1,
    1,0,
    1,1
  ]);

  var positionBuffer=gl.createBuffer();

  gl.bindBuffer(gl.ARRAY_BUFFER,positionBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    positions,
    gl.STATIC_DRAW
  );

  var positionLocation=gl.getAttribLocation(
    program,
    'aPosition'
  );

  gl.enableVertexAttribArray(positionLocation);

  gl.vertexAttribPointer(
    positionLocation,
    2,
    gl.FLOAT,
    false,
    0,
    0
  );

  var uvBuffer=gl.createBuffer();

  gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    uvs,
    gl.STATIC_DRAW
  );

  var uvLocation=gl.getAttribLocation(
    program,
    'aUV'
  );

  gl.enableVertexAttribArray(uvLocation);

  gl.vertexAttribPointer(
    uvLocation,
    2,
    gl.FLOAT,
    false,
    0,
    0
  );

  var texture=gl.createTexture();

  gl.bindTexture(gl.TEXTURE_2D,texture);

  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_S,
    gl.CLAMP_TO_EDGE
  );

  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_T,
    gl.CLAMP_TO_EDGE
  );

  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR
  );

  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MAG_FILTER,
    gl.LINEAR
  );

  gl.pixelStorei(
    gl.UNPACK_FLIP_Y_WEBGL,
    true
  );

  function resizeCanvas(){

    if(!video.videoWidth||!video.videoHeight)return;

    var width=video.videoWidth;
    var height=video.videoHeight/2;

    if(
      canvas.width!==width||
      canvas.height!==height
    ){
      canvas.width=width;
      canvas.height=height;

      gl.viewport(
        0,
        0,
        canvas.width,
        canvas.height
      );
    }

  }

  function drawFrame(){

    if(
      video.readyState<2||
      video.paused||
      video.ended
    ){
      requestNextFrame();
      return;
    }

    resizeCanvas();

    gl.bindTexture(
      gl.TEXTURE_2D,
      texture
    );

    try{

      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        video
      );

    }catch(error){

      console.warn(
        'Alpha video texture error:',
        error
      );

      requestNextFrame();
      return;
    }

    gl.clearColor(
      0,
      0,
      0,
      0
    );

    gl.clear(
      gl.COLOR_BUFFER_BIT
    );

    gl.drawArrays(
      gl.TRIANGLES,
      0,
      6
    );

    requestNextFrame();

  }

  function requestNextFrame(){

    if(
      'requestVideoFrameCallback' in video
    ){

      video.requestVideoFrameCallback(
        drawFrame
      );

    }else{

      requestAnimationFrame(
        drawFrame
      );

    }

  }

  video.addEventListener(
    'loadedmetadata',
    function(){

      resizeCanvas();

      var playPromise=video.play();

      if(
        playPromise&&
        typeof playPromise.catch==='function'
      ){
        playPromise.catch(function(){});
      }

    }
  );

  video.addEventListener(
    'playing',
    function(){

      if(root.dataset.alphaRendering==='true')return;

      root.dataset.alphaRendering='true';

      requestNextFrame();

    }
  );

  video.load();

}


function hexLoadAlphaVideo(root){

  if(!root)return;

  hexInitAlphaVideo(root);

}


function hexLoadAllAlphaVideos(scope){

  var target=scope||document;

  target
    .querySelectorAll('.hex-alpha-video')
    .forEach(function(root){

      hexInitAlphaVideo(root);

    });

}

/* =======================================
   開幕アニメーション
======================================= */
function hexCreateLoadingLabel(){
  var label=document.createElement('div');
  label.className='hex-simple-loader-label';
  label.setAttribute('role','status');
  label.setAttribute('aria-label','LOADING');
  label.textContent='LOADING';
  Array.from('...').forEach(function(dot,index){
    var marker=document.createElement('b');
    marker.textContent=dot;
    marker.setAttribute('aria-hidden','true');
    marker.style.setProperty('--hex-loader-dot-index',index);
    label.appendChild(marker);
  });
  return label;
}

function hexCreateArticleLoadingIntro(page,params,intro){
  if(!hexIsArticleDetail(params))return intro;
  var title=page.querySelector('.gc_auto_frame_post_item_title h2');
  var text=title&&hexCleanArticleTitle(title.textContent);
  if(!text)return intro;

  if(!intro){
    intro=document.createElement('div');
    intro.className='hex-intro';
  }
  var copy=document.createElement('h4');
  copy.className='hex-article-loading-title';
  copy.textContent=text;
  intro.replaceChildren(copy);
  return intro;
}

function hexAddLoadingHeaderLogo(cover){
  var images=document.querySelectorAll('.headermenu_type8 .headermenu_logo img');
  for(var image of images){
    var rect=image.getBoundingClientRect();
    if(!rect.width||!rect.height)continue;
    var src=image.currentSrc||image.getAttribute('src');
    if(!src)continue;
    var logo=document.createElement('img');
    logo.className='hex-loading-header-logo';
    logo.src=src;
    logo.alt='';
    logo.setAttribute('aria-hidden','true');
    Object.assign(logo.style,{
      left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',
      objectFit:getComputedStyle(image).objectFit
    });
    cover.appendChild(logo);
    break;
  }
}

/* DOM準備後も、読み込んだJSと同じ環境のopeningフォルダを参照する。 */
const HEX_OPENING_IMAGE_ROOT=(function(){
  var ownScript=document.currentScript;
  var base=HEX_IS_PRODUCTION
    ?'https://hokuriku-ex.github.io/hex-ui/'
    :'https://hokuriku-ex.github.io/hex-ui-dev/';
  if(ownScript&&ownScript.src){
    try{base=new URL('../',ownScript.src).href;}catch(error){}
  }
  return new URL('images/opening/',base).href;
})();
hexReady(function(){
  "use strict";

  /* ファイル名だけの指定を補完し、URL・パス指定はそのまま使う。 */
  function resolveOpeningImage(file){
    file=(file||'').trim();
    if(!/^[^/\\?#]+\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i.test(file))return file;
    return new URL(file,HEX_OPENING_IMAGE_ROOT).href;
  }

  function openingIntroImageSrc(image){
    var file=image.getAttribute('src')||image.getAttribute('data-src')||'';
    var resolved=resolveOpeningImage(file);
    return resolved!==file.trim()?resolved:(image.currentSrc||resolved);
  }

  /* 閲覧済み記録はlocalStorage、リプレイ要求はタブ内だけのsessionStorage。 */
  var STORAGE_KEY="hex_top_opening_viewed";
  var REPLAY_KEY="hex_top_opening_replay";
  var HERO_INTRO_COMPLETE_KEY="hex_top_hero_intro_complete";
  var HEADER_LOGO_NAVIGATION_KEY="hex_top_header_logo_navigation";

  /* 常に表示true　本番公開時false */
  var FORCE_PLAY=false;
  var PLAY_FINAL_LOGO=false;

  /* SKIP時に開幕画面が消える時間 */
  var SKIP_FADE_DURATION=500;
  /* ドット1〜7の表示時間（ms）。0はその場面の自動進行・終了を停止。 */
  var OPENING_SCENE_DURATIONS_MS={
    1:1500,
    2:1500,
    3:1500,
    4:1500,
    5:2000,
    6:2000,
    7:4000
  };
  function getOpeningSceneDuration(sceneNumber){
    var duration=OPENING_SCENE_DURATIONS_MS[sceneNumber];
    return Number.isFinite(duration)&&duration>=0?duration:3000;
  }
  var sharedNav=null;
  var heroIntroTimer=null;
  var returnedHeroTitleTimer=null;
  var heroCatchRun=0;
  var heroIntroStarted=false;
  var heroIntroDeparted=false;

  function showHeroGuide(onDismiss){
    var guide=document.createElement('dialog');
    if(typeof guide.showModal!=='function')return false;
    guide.className='hex-hero-guide';
    guide.setAttribute('data-lenis-prevent','');
    guide.setAttribute('aria-labelledby','hex-hero-guide-title');
    guide.setAttribute('aria-describedby','hex-hero-guide-instructions');
    guide.innerHTML=
      '<div class="hex-hero-guide-circle">'+
        '<i class="fa-regular fa-hand-pointer" aria-hidden="true"></i>'+
        '<p id="hex-hero-guide-title">外構づくりの現場を、<br>のぞいてみよう。</p>'+
        '<p id="hex-hero-guide-instructions" lang="en">DRAG ＆ ZOOM<br>OR<br>SWIPE</p>'+
      '</div>'+
      '<button type="button" class="hex-hero-guide-start" autofocus>START</button>';
    function cancelGuide(){
      closeGuide(false);
    }
    function closeGuide(play){
      if(!guide.open)return;
      var cursor=guide.querySelector('.hex-follow-cursor');
      if(cursor)document.body.appendChild(cursor);
      guide.close();
      guide.remove();
      document.removeEventListener('hex:hero-departed',cancelGuide);
      document.removeEventListener('hex:hero-intro-reset',cancelGuide);
      if(play)onDismiss();
    }
    guide.addEventListener('click',function(event){
      if(!event.target.closest('.hex-hero-guide-circle'))closeGuide(true);
    });
    guide.addEventListener('cancel',function(event){
      event.preventDefault();
      closeGuide(true);
    });
    document.addEventListener('hex:hero-departed',cancelGuide);
    document.addEventListener('hex:hero-intro-reset',cancelGuide);
    document.body.appendChild(guide);
    guide.showModal();
    var cursor=document.querySelector('.hex-follow-cursor');
    if(cursor)guide.appendChild(cursor);
    return true;
  }

  function selectHeroDot(){
    if(!sharedNav){return;}
    var dots=sharedNav.querySelectorAll('.hex-progress-dot');
    dots.forEach(function(dot,index){
      var current=index===dots.length-1;
      dot.classList.toggle('is-current',current);
      dot.classList.toggle('is-passed',!current);
      dot.classList.remove('is-timing');
      if(current){dot.setAttribute('aria-current','step');}
      else{dot.removeAttribute('aria-current');}
    });
  }

  function startHeroDotRing(){
    if(!sharedNav)return;
    var dot=sharedNav.querySelector('.hex-progress-dot:last-child');
    if(!dot||dot.classList.contains('is-timing'))return;
    selectHeroDot();
    var duration=getOpeningSceneDuration(7);
    if(!duration)return;
    dot.classList.remove('is-hero-countdown');
    dot.style.setProperty('--hex-opening-auto-duration',duration+'ms');
    void dot.offsetWidth;
    dot.classList.add('is-timing');
  }

  function stopHeroIntro(){
    window.clearTimeout(heroIntroTimer);
    heroIntroTimer=null;
    if(returnedHeroTitleTimer!==null){
      window.clearTimeout(returnedHeroTitleTimer);
      returnedHeroTitleTimer=null;
      var copy=document.querySelector('.hex-hero-catch.is-return-title-visible');
      if(copy)copy.classList.remove('is-return-title-visible','is-catch-visible');
    }
    if(sharedNav){sharedNav.querySelectorAll('.is-timing').forEach(function(dot){
      dot.classList.remove('is-timing');
    });}
  }

  function startHeroIntro(){
    if(heroIntroStarted||heroIntroDeparted){return;}
    heroIntroStarted=true;
    var hero=document.querySelector('.hex-hero-wrap');
    hero.classList.add('is-intro-playing');
    hero.classList.remove('is-intro-complete');
    startHeroDotRing();
    if(isReducedMotion()||document.documentElement.classList.contains('hex-motion-load-error')){
      document.dispatchEvent(new Event('hex:hero-subtitle-start'));
      document.dispatchEvent(new Event('hex:hero-subtitle-complete'));
    }
  }

  // Start the image-stage countdown after the subtitle and controls have popped in.
  document.addEventListener('hex:hero-subtitle-complete',function(){
    if(!heroIntroStarted||heroIntroDeparted||heroIntroTimer!==null)return;
    var duration=getOpeningSceneDuration(7);
    var hero=document.querySelector('.hex-hero-wrap');
    if(!duration){return;}
    var dot=sharedNav&&sharedNav.querySelector('.hex-progress-dot:last-child.is-timing');
    if(dot){
      var progress=getComputedStyle(dot,'::after').getPropertyValue('--hex-opening-ring-progress');
      dot.style.setProperty('--hex-hero-ring-start',progress.trim()||'0deg');
      dot.classList.add('is-hero-countdown');
    }
    heroIntroTimer=window.setTimeout(function(){
      if(heroIntroDeparted){return;}
      /* 時間終了で外周タイマーだけ消し、現在位置の丸は残す。 */
      stopHeroIntro();
      hero.classList.remove('is-intro-playing');
      hero.classList.add('is-intro-complete');
      var copy=hero.querySelector('.hex-hero-catch');
      if(copy){copy.classList.add('is-exploring');}
      hero.classList.add('is-clip-revealed');
      try{
        sessionStorage.setItem(HERO_INTRO_COMPLETE_KEY,"1");
      }catch(error){}
      document.dispatchEvent(new Event('hex:hero-intro-complete'));
    },duration);
  });

  document.addEventListener('hex:hero-restart',function(){
    stopHeroIntro();
    heroIntroStarted=false;
    heroIntroDeparted=false;
    var hero=document.querySelector('.hex-hero-wrap');
    hero.classList.remove('is-intro-departed','is-intro-complete','is-intro-playing','is-clip-revealed');
    var copy=hero.querySelector('.hex-hero-catch');
    if(copy){copy.classList.remove('is-catch-visible','is-exploring');}
    if(sharedNav){sharedNav.hidden=false;}
    startHeroDotRing();
    document.dispatchEvent(new Event('hex:hero-intro-reset'));
    showHeroCatch(0);
  });

  document.addEventListener('hex:hero-return-complete',function(){
    stopHeroIntro();
    heroCatchRun+=1;
    heroIntroStarted=true;
    heroIntroDeparted=false;
    if(sharedNav){sharedNav.hidden=false;}
    selectHeroDot();
    document.dispatchEvent(new Event('hex:hero-intro-complete'));
    if(!document.documentElement.classList.contains('hex-hero-display-wait')){
      showReturnedHeroTitle();
    }
  });

  document.addEventListener('hex:hero-departed',function(){
    heroIntroDeparted=true;
    heroCatchRun+=1;
    stopHeroIntro();
    var hero=document.querySelector('.hex-hero-wrap');
    hero.classList.remove('is-intro-playing','is-intro-complete');
    hero.classList.add('is-intro-departed');
    if(sharedNav){sharedNav.hidden=true;}
  });

  /* 開幕を再生せず直接ヒーローを表示する際のフェード時間 */
  var DIRECT_HERO_FADE_DURATION=1000;

  /* 開幕1シーンを進めるためのスクロール量 */
  var SCENE_SCROLL_DISTANCE=760;

  function isReducedMotion(){
    return(
      window.matchMedia&&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function isTopPage(){
    return !!document.querySelector(".hex-hero-wrap");
  }

  // 自動表示の閲覧記録は期限を設けずlocalStorageへ保存する。
  // ストレージが利用できない環境でも、開幕の初期化は止めない。
  function hasViewedOpening(){
    try{
      return window.localStorage.getItem(STORAGE_KEY)==="1";
    }catch(error){return false;}
  }

  function rememberOpeningViewed(){
    try{
      window.localStorage.setItem(STORAGE_KEY,"1");
    }catch(error){}
  }

  function isReplayRequested(){
    try{
      return sessionStorage.getItem(REPLAY_KEY)==="1";
    }catch(error){
      return false;
    }
  }

  document.addEventListener('click',function(event){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    var logo=event.target.closest&&event.target.closest('.headermenu_logo');
    if(!logo)return;
    var link=event.target.closest('a[href]');
    if(link&&((link.target&&link.target!=='_self')||link.hasAttribute('download')))return;
    try{
      sessionStorage.setItem(HEADER_LOGO_NAVIGATION_KEY,String(Date.now()));
    }catch(error){}
  },true);

  function consumeHeaderLogoNavigation(){
    try{
      var clickedAt=Number(sessionStorage.getItem(HEADER_LOGO_NAVIGATION_KEY));
      sessionStorage.removeItem(HEADER_LOGO_NAVIGATION_KEY);
      return clickedAt>0&&Date.now()-clickedAt<30000;
    }catch(error){return false;}
  }

  function shouldRestoreCompletedHero(fromHeaderLogo){
    try{
      if(sessionStorage.getItem(HERO_INTRO_COMPLETE_KEY)!=="1")return false;
      if(fromHeaderLogo)return true;
      var navigation=performance.getEntriesByType('navigation')[0];
      return !!navigation&&navigation.type==='reload';
    }catch(error){return false;}
  }

  function clearReplayRequest(){
    try{
      sessionStorage.removeItem(REPLAY_KEY);
    }catch(error){}
  }

  function createOpeningReplayButton(){
    var hero=document.querySelector(".hex-hero-sticky")||
      document.querySelector(".hex-hero-wrap");
    var button;
    var updateRequested=false;

    if(!hero||document.querySelector(".hex-opening-replay")){
      return;
    }

    button=document.createElement("button");
    button.className="hex-opening-replay is-outside-hero";
    button.type="button";
    button.setAttribute("aria-label","開幕演出をもう一度見る");
    button.innerHTML=
      '<i class="fa-solid fa-rotate-right" aria-hidden="true"></i>'+ 
      '<span>REPLAY</span>';

    function updateReplayVisibility(){
      var rect=hero.getBoundingClientRect();
      var buttonBottom=button.getBoundingClientRect().bottom;
      var visible=rect.top<window.hexViewportHeight()&&
        rect.bottom>buttonBottom+16&&
        hero.closest('.hex-hero-wrap').classList.contains('is-subtitle-started')&&
        !hero.closest('.hex-hero-wrap').classList.contains('is-intro-departed')&&
        !hero.closest('.hex-hero-wrap').classList.contains('is-welcome-transition');
      var wasHidden=button.classList.contains('is-outside-hero');
      button.classList.toggle('is-outside-hero',!visible);
      button.setAttribute('aria-hidden',visible?'false':'true');
      button.tabIndex=visible?0:-1;
      if(visible&&wasHidden&&!hero.closest('.hex-hero-wrap').classList.contains('is-returned-complete')){
        hexPlayHeroControlPop(button);
      }
      updateRequested=false;
    }

    function requestReplayUpdate(){
      if(updateRequested){return;}
      updateRequested=true;
      window.requestAnimationFrame(updateReplayVisibility);
    }

    [
      "pointerdown",
      "mousedown",
      "touchstart"
    ].forEach(function(eventName){
      button.addEventListener(
        eventName,
        function(event){
          event.stopPropagation();
        },
        {passive:eventName==="touchstart"}
      );
    });

    button.addEventListener("click",function(event){
      event.preventDefault();
      event.stopPropagation();

      /* 次の読み込みで開幕を強制再生 */
      try{
        sessionStorage.setItem(REPLAY_KEY,"1");
      }catch(error){}

      /* REPLAY後はページ先頭から開始 */
      if("scrollRestoration" in window.history){
        window.history.scrollRestoration="manual";
      }

      window.location.reload();
    });

    /* 横スクロールするヒーロー内のクリップを避ける */
    document.body.appendChild(button);
    window.addEventListener('scroll',requestReplayUpdate,{passive:true});
    window.addEventListener('hex:viewport-resize',requestReplayUpdate);
    document.addEventListener('hex:hero-subtitle-start',updateReplayVisibility);
    document.addEventListener('hex:hero-subtitle-reset',requestReplayUpdate);
    ['hex:opening-finished','hex:hero-intro-complete','hex:hero-departed','hex:hero-intro-reset'].forEach(function(name){
      document.addEventListener(name,requestReplayUpdate);
    });
    requestReplayUpdate();
  }

  /* CMSに登録されたPC/SP画像URLを記述順で取得する */
  function collectOpeningSlides(){
    var start=document.querySelector(".hex-opening-slide-start");
    var end=document.querySelector(".hex-opening-slide-end");
    var sources=[];
    var slides=[];
    var current;

    if(!start||!end){
      return slides;
    }

    /* 開始・終了マーカー間にある登録要素だけを取得する */
    current=start.nextElementSibling;

    while(current&&current!==end){
      if(current.matches(".hex-opening-slide-source")){
        sources.push(current);
      }

      current=current.nextElementSibling;
    }

    /* HOPWEB側で各要素が別ブロックになる場合にも対応 */
    if(!sources.length){
      sources=Array.prototype.filter.call(
        document.querySelectorAll(".hex-opening-slide-source"),
        function(source){
          return source.compareDocumentPosition(start)&
            Node.DOCUMENT_POSITION_PRECEDING&&
            source.compareDocumentPosition(end)&
            Node.DOCUMENT_POSITION_FOLLOWING;
        }
      );
    }

    sources.forEach(function(source){
      var pcSrc=resolveOpeningImage(source.getAttribute("data-pc-image"));
      var spSrc=resolveOpeningImage(source.getAttribute("data-sp-image"));
      var title=source.getAttribute("data-title")||"";

      pcSrc=pcSrc||spSrc;
      spSrc=spSrc||pcSrc;

      if(!pcSrc){
        return;
      }

      slides.push({
        title:title,
        subtitle:source.getAttribute("data-subtitle")||"",
        pcSrc:pcSrc,
        spSrc:spSrc,
        alt:source.getAttribute("data-alt")||title,
        pcPosition:
          source.getAttribute("data-pc-position")||
          source.getAttribute("data-position")||
          "center",
        spPosition:
          source.getAttribute("data-sp-position")||
          source.getAttribute("data-position")||
          "center"
      });
    });

    /* CMS入力用ブロックを本文から取り除く */
    [start].concat(sources,[end]).forEach(function(element){
      var block=null;

      if(typeof window.hexBaseBlock==="function"){
        block=window.hexBaseBlock(element);
      }

      if(block&&block.parentNode){
        block.parentNode.removeChild(block);
      }else if(element.parentNode){
        element.parentNode.removeChild(element);
      }
    });

    return slides;
  }

  function createOpeningSlides(opening,slides){
    var stage=document.createElement("div");

    stage.className="hex-opening-slides";

    slides.forEach(function(item,index){
      var slide=document.createElement("div");
      var picture=document.createElement("picture");
      var source=document.createElement("source");
      var image=document.createElement("img");
      var title=document.createElement("p");

      slide.className="hex-opening-slide";
      slide.setAttribute("data-slide-index",String(index));

      picture.className="hex-opening-slide-picture";
      source.media="(max-width:768px)";
      source.srcset=item.spSrc;

      image.className="hex-opening-slide-image";
      image.src=item.pcSrc;
      image.alt=item.alt;
      image.decoding="async";
      image.loading="eager";
      image.draggable=false;
      image.style.setProperty("--hex-slide-pc-position",item.pcPosition);
      image.style.setProperty("--hex-slide-sp-position",item.spPosition);

      if(index===0){
        image.fetchPriority="high";
      }

      picture.appendChild(source);
      picture.appendChild(image);
      slide.appendChild(picture);

      if(item.title||item.subtitle){
        var catchCopy=document.createElement("div");
        catchCopy.className="hex-opening-slide-catch";
        if(item.title){
          title.className="hex-opening-slide-title";
          title.textContent=item.title;
          catchCopy.appendChild(title);
        }
        if(item.subtitle){
          var subtitle=document.createElement("p");
          subtitle.className="hex-opening-slide-subtitle";
          subtitle.textContent=item.subtitle;
          catchCopy.appendChild(subtitle);
        }
        slide.appendChild(catchCopy);
        if(item.title){
          prepareOpeningIntroCharRoll(title);
          if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(title);
        }
      }

      stage.appendChild(slide);
    });

    opening.insertBefore(stage,opening.firstChild);
    return stage;
  }

  function collectOpeningIntro(){
    var source=document.querySelector(".hex-opening-intro-source");
    var pcImage;
    var spImage;
    var main;
    var sub;
    var sourceBlock;
    var data;

    if(!source){
      return null;
    }

    pcImage=source.querySelector(".hex-opening-intro-pc img");
    spImage=source.querySelector(".hex-opening-intro-sp img");
    main=source.querySelector(".hex-opening-intro-main");
    sub=source.querySelector(".hex-opening-intro-sub");

    if(source.getAttribute('data-hero-scene')==='true'){
      var heroCopy=document.querySelector('.hex-hero-wrap .hex-hero-catch');
      function heroTitle(kind){
        var title=heroCopy&&heroCopy.querySelector('.hex-opening-'+kind);
        var span=document.createElement('span');
        span.textContent=title?(title.textContent||'').replace(/\u00a0/g,' '):'';
        return span.innerHTML;
      }
      data={heroScene:true, sequence:source.querySelector(".hex-opening-copy-sequence"),
        main:main?main.innerHTML:heroTitle('main'),
        sub:sub?sub.innerHTML:heroTitle('sub')
      };
      sourceBlock=typeof window.hexBaseBlock==='function'?window.hexBaseBlock(source):null;
      (sourceBlock||source).remove();
      return data;
    }

    if(!pcImage&&!spImage){
      return null;
    }

    pcImage=pcImage||spImage;
    spImage=spImage||pcImage;

    data={
      pcSrc:openingIntroImageSrc(pcImage),
      spSrc:openingIntroImageSrc(spImage),
      alt:pcImage.getAttribute("alt")||"",
      pcPosition:pcImage.getAttribute("data-position")||"center",
      spPosition:spImage.getAttribute("data-position")||"center",
      main:main ? main.innerHTML : "",
      sub:sub ? sub.innerHTML : ""
    };

    if(typeof window.hexBaseBlock==="function"){
      sourceBlock=window.hexBaseBlock(source);
    }

    if(sourceBlock){
      sourceBlock.remove();
    }else{
      source.remove();
    }

    return data;
  }

  function prepareOpeningIntroCharRoll(main){
    var textValue;

    if(!main||main._hexOpeningSharedRoll){return;}
    if(typeof window.hexCreateCatchRoll==='function'&&main.parentElement){
      if(main.dataset.hexOpeningCharRollReady==='1')main.textContent=main.textContent.replace(/\u00a0/g,' ');
      main.classList.remove('has-hex-opening-char-roll','is-char-roll-played');
      main._hexOpeningSharedRoll=window.hexCreateCatchRoll(main);
      return;
    }
    // 共通演出の読み込みが遅い場合も、同じ文字間隔とサブのタイミングで表示する。
    if(!main._hexOpeningRollWaiting){
      main._hexOpeningRollWaiting=true;
      document.addEventListener('hex:catch-roll-ready',function(){
        prepareOpeningIntroCharRoll(main);
        var stage=main.closest('.hex-opening-intro-stage,.hex-opening-message-stage,.hex-opening-slide');
        if(main._hexOpeningSharedRoll&&stage&&stage.classList.contains('is-v2-entered')&&!isReducedMotion()){
          main._hexOpeningSharedRoll.play();
        }
      },{once:true});
    }
    if(main.dataset.hexOpeningCharRollReady==="1")return;
    textValue=(main.textContent||"").trim();
    if(!textValue){
      return;
    }

    main.textContent="";
    main.dataset.hexOpeningCharRollReady="1";
    main.classList.add("has-hex-opening-char-roll");
    main.setAttribute("aria-label",textValue);
    if(main.parentElement){
      main.parentElement.style.setProperty('--hex-opening-intro-sub-delay',((.5+(Array.from(textValue).length-1)*(.07*5/6))/2)+'s');
    }
    var mobileBreak=/^What Shall We Draw\?$/i.test(textValue)?'What Shall'.length:
      (/^Draw Your Everyday With$/i.test(textValue)?'Draw Your'.length:-1);
    if(mobileBreak!==-1)main.classList.add('hex-sp-two-line-catch');

    Array.from(textValue).forEach(function(character,index){
      var span=document.createElement("span");

      span.className="hex-opening-intro-char";
      if(index===mobileBreak)span.classList.add('hex-catch-roll-mobile-break');
      span.setAttribute("aria-hidden","true");
      span.style.setProperty(
        "--hex-opening-char-index",
        String(index)
      );
      hexSetCatchRollCharacter(span,character);
      main.appendChild(span);
    });
    if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(main);
  }

  function createOpeningIntro(opening,data){
    var stage=document.createElement("div");
    var picture=document.createElement("picture");
    var source=document.createElement("source");
    var image=document.createElement("img");
    var catchBox=document.createElement("div");
    var main=document.createElement("span");
    var sub=document.createElement("span");

    stage.className="hex-opening-intro-stage";
    if(data.heroScene){stage.classList.add('is-hero-scene');}
    picture.className="hex-opening-intro-picture";
    source.media="(max-width:768px)";
    if(!data.heroScene)source.srcset=data.spSrc;

    image.className="hex-opening-intro-photo";
    if(!data.heroScene)image.src=data.pcSrc;
    image.alt=data.alt;
    image.decoding="async";
    image.loading="eager";
    image.fetchPriority="high";
    image.draggable=false;
    image.style.setProperty("--hex-intro-pc-position",data.pcPosition);
    image.style.setProperty("--hex-intro-sp-position",data.spPosition);

    picture.appendChild(source);
    picture.appendChild(image);
    if(data.heroScene){
      var staticScene=window.hexHero&&window.hexHero.createOpeningIntroScene&&window.hexHero.createOpeningIntroScene();
      if(staticScene)stage.appendChild(staticScene);
    }else{
      stage.appendChild(picture);
    }

    catchBox.className="hex-opening-intro-catch"+(data.heroScene?' hex-handoff-copy':'');

    if(data.sequence){
      catchBox.appendChild(data.sequence);
      stage.appendChild(catchBox);
      var firstLine=data.sequence.querySelector(':scope > div:first-child > [lang="ja"]:only-child');
      if(firstLine&&!firstLine.children.length&&!isReducedMotion()){
        var characters=Array.from(firstLine.textContent.trim());
        firstLine.textContent='';
        firstLine.parentElement.classList.add('hex-opening-copy-stagger');
        characters.forEach(function(character,index){
          var letter=document.createElement('span');
          letter.className='hex-opening-copy-letter';
          letter.textContent=character;
          letter.style.setProperty('--letter-delay',(index*100)+'ms');
          firstLine.appendChild(letter);
        });
      }
      var groups=Array.from(data.sequence.children);
      var copyTime=0;
      groups.forEach(function(group,index){
        var duration=index===0&&groups.length>1?3000:2000;
        group.style.setProperty('--copy-start',copyTime+'ms');
        copyTime+=duration;
        group.style.setProperty('--copy-exit',(index===0?2000:copyTime-200)+'ms');
      });
      stage.dataset.copyDuration=copyTime;
      opening.insertBefore(stage,opening.firstChild);
      if(staticScene&&staticScene._hexSyncStaticHero)staticScene._hexSyncStaticHero();
      return stage;
    }

    if(data.main){
      main.className="hex-opening-intro-main hex-opening-main";
      main.innerHTML=data.main;
      catchBox.appendChild(main);
    }

    if(data.sub){
      sub.className="hex-opening-intro-sub hex-opening-sub";
      sub.innerHTML=data.sub;
      catchBox.appendChild(sub);
    }

    if(data.main||data.sub){
      stage.appendChild(catchBox);
    }

    opening.insertBefore(stage,opening.firstChild);
    if(data.heroScene&&staticScene&&staticScene._hexSyncStaticHero)staticScene._hexSyncStaticHero();
    if(data.main)prepareOpeningIntroCharRoll(main);

    return stage;
  }

  function collectOpeningMessage(){
    var source=document.querySelector(".hex-opening-message-source");
    var first;
    var main;
    var sub;
    var finalCopy;
    var sourceBlock;
    var data;

    if(!source){
      return null;
    }

    main=source.querySelector(".hex-opening-message-main");
    sub=source.querySelector(".hex-opening-message-sub");
    first=source.querySelector(".hex-opening-message-first");
    finalCopy=source.querySelector(".hex-opening-message-final");

    if(!main&&!sub&&!first&&!finalCopy){
      return null;
    }

    data={
      main:main ? main.innerHTML : "",
      sub:sub ? sub.innerHTML : "",
      first:first ? first.innerHTML : "",
      finalCopy:finalCopy ? finalCopy.innerHTML : ""
    };

    if(typeof window.hexBaseBlock==="function"){
      sourceBlock=window.hexBaseBlock(source);
    }

    if(sourceBlock){
      sourceBlock.remove();
    }else{
      source.remove();
    }

    return data;
  }

  function createOpeningMessage(opening,data){
    var stage=document.createElement("div");
    var first=document.createElement("div");
    var logoStage=opening.querySelector(".hex-opening-logo-stage");
    stage.className="hex-opening-message-stage";
    if(data.main||data.sub){
      var catchBox=document.createElement("div");
      var main=document.createElement("span");
      var sub=document.createElement("span");
      catchBox.className="hex-opening-intro-catch hex-opening-message-catch";
      if(data.main){
        main.className="hex-opening-intro-main hex-opening-main hex-opening-message-main";
        main.innerHTML=data.main;catchBox.appendChild(main);
      }
      if(data.sub){
        sub.className="hex-opening-intro-sub hex-opening-sub hex-opening-message-sub";
        sub.innerHTML=data.sub;catchBox.appendChild(sub);
      }
      stage.appendChild(catchBox);
    }else if(data.first){
      first.className="hex-opening-message-first";
      first.innerHTML=data.first;
      stage.appendChild(first);
    }
    // ローディング時のロゴアニメは残すが、独立した開幕シーンにはしない。
    if(logoStage){
      var logoSource=document.createElement("div");
      logoSource.className="hex-opening-loader-logo-source";
      logoSource.hidden=true;
      logoSource.setAttribute("aria-hidden","true");
      logoSource.style.setProperty("display","none","important");
      logoSource.appendChild(logoStage);
      opening.appendChild(logoSource);
    }
    opening.insertBefore(stage,opening.firstChild);
    var title=stage.querySelector('.hex-opening-message-main');
    if(title)prepareOpeningIntroCharRoll(title);
    return stage;
  }

  // 通常再生・閲覧済みスキップ・リプレイで同じ場面リストを使う。
  function createFinalLogo(opening){
    var logoStory=opening.querySelector(".hex-logo-story");
    var logoCompanyImage=logoStory&&logoStory.querySelector(
      ".hex-logo-company-name image"
    );
    var logoCompanyHref=logoCompanyImage&&
      logoCompanyImage.getAttribute("href");
    var logoCompanyWhiteHref=logoCompanyHref;
    if(!logoStory)return null;
    var stage=opening.querySelector('.hex-opening-final-logo');
    if(!stage){
      stage=document.createElement('div');
      stage.className='hex-opening-final-logo';
      stage.classList.toggle('is-background-only',!PLAY_FINAL_LOGO);
      opening.appendChild(stage);
      stage.appendChild(logoStory);
      var caption=document.createElement('div');
      caption.className='hex-opening-logo-caption';
      Array.from('With 北陸エクステリア株式会社').forEach(function(character,index){
        var letter=document.createElement('span');
        letter.textContent=character;
        letter.style.setProperty('--letter-delay',(index*100)+'ms');
        caption.appendChild(letter);
      });
      stage.appendChild(caption);
      logoStory.classList.add('hex-simple-loader-logo');
      if(
        logoCompanyHref&&
        logoCompanyHref.indexOf("data:image/svg+xml;base64,")===0
      ){
        try{
          logoCompanyWhiteHref=
            "data:image/svg+xml;base64,"+
            window.btoa(
              window.atob(
                logoCompanyHref.slice("data:image/svg+xml;base64,".length)
              ).replace(/#(?:1f2774|265ab0)/gi,"#ffffff")
            );
        }catch(error){
          logoCompanyWhiteHref=logoCompanyHref;
        }
      }
      if(logoCompanyImage&&logoCompanyWhiteHref){
        logoCompanyImage.setAttribute("href",logoCompanyWhiteHref);
      }
    }
    stage.dataset.copyDuration="2350";
    return stage;
  }

  function collectOpeningScenes(opening,introStage,slideStage,messageStage){
    var scenes=[];
    if(slideStage){
      Array.prototype.forEach.call(slideStage.querySelectorAll(".hex-opening-slide"),function(slide){scenes.push(slide);});
    }
    if(introStage)scenes.push(introStage);
    if(messageStage&&messageStage.children.length)scenes.push(messageStage);
    var logo=createFinalLogo(opening);
    if(PLAY_FINAL_LOGO&&logo)scenes.push(logo);
    return scenes;
  }

  /*
   * 開幕を再生しない場合も、CMSへ登録した
   * 開幕専用の入力ブロックを本文上から取り除く。
   */
  function removeOpeningSourceBlocks(){
    collectOpeningIntro();
    collectOpeningSlides();
    collectOpeningMessage();
  }


  function createOpeningElement(){
    var opening=document.createElement("div");
    var curtain=document.createElement("div");

    opening.className="hex-opening is-scroll-driven";
    opening.setAttribute("aria-label","開幕コンテンツ");

    opening.innerHTML=
      '<button class="hex-opening-skip" type="button" '+
        'aria-label="開幕演出をスキップ">'+
        '<span>SKIP</span>'+
        '<i class="fa-solid fa-forward-step" aria-hidden="true"></i>'+
      '</button>'+
      '<div class="hex-opening-logo-stage">'+
        '<svg class="hex-logo-story" xmlns="http://www.w3.org/2000/svg" '+
          'viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" '+
          'role="img" aria-label="お客様と私たちが夢を受け止め、ロゴになるアニメーション">'+
          '<defs>'+ 
            '<mask id="hex-logo-front-left-mask" maskUnits="userSpaceOnUse" '+
              'x="-20" y="40" width="78" height="72">'+
              '<rect x="-20" y="40" width="78" height="72" fill="#000" />'+
              '<path class="hex-logo-front-left-mask-path" '+
                'pathLength="1" '+
                'd="M10 52 L17.386 55.094 C-4 64 -4 79 25.988 91.762 C35 95 45 97 55 98" '+
                'fill="none" stroke="#fff" stroke-width="40" '+
                'stroke-linecap="square" stroke-linejoin="round" />'+
            '</mask>'+ 
            '<mask id="hex-logo-front-center-mask" maskUnits="userSpaceOnUse" '+
              'x="48" y="76" width="82" height="32">'+
              '<rect x="48" y="76" width="82" height="32" fill="#000" />'+
              '<path class="hex-logo-front-center-mask-path" '+
                'pathLength="1" '+
                'd="M44 88 L51 91 C72 100 103 100 124 91" '+
                'fill="none" stroke="#fff" stroke-width="28" '+
                'stroke-linecap="square" stroke-linejoin="round" />'+
            '</mask>'+ 
            '<clipPath id="hex-logo-front-right-clip" clipPathUnits="userSpaceOnUse">'+
              '<rect class="hex-logo-front-right-clip-rect" '+
                'x="0" y="35" width="52" height="80" />'+
            '</clipPath>'+ 
            '<mask id="hex-logo-back-arm-mask" maskUnits="userSpaceOnUse" '+
              'x="45" y="34" width="85" height="25">'+
              '<rect x="45" y="34" width="85" height="25" fill="#000" />'+
              '<path class="hex-logo-back-arm-mask-path" '+
                'd="M129 50 L121.293 48.899 C101 46.2 75 46.2 53.664 49.277" '+
                'fill="none" stroke="#fff" stroke-width="16" '+
                'stroke-linecap="square" />'+
            '</mask>'+ 
            '<path id="hex-logo-front-left-path" '+
              'd="M -32.887113,10.258946 C -42.533616,6.0614317 -48.29727,0.90748595 -48.29727,-4.6868551 c 0,-7.0063119 8.931522,-13.3479159 23.370118,-17.9443369 h 0.0015 v -0.0015 l 0.0015,-0.0015 h 0.0015 c 0.0043,-0.0018 0.0086,-0.0031 0.01318,-0.0044 0.01068,-0.0031 0.02199,-0.0044 0.03369,-0.0044 h 0.03516 c 0.06655,0 0.120117,0.05357 0.120117,0.120117 v 0.213867 c 0,0.0333 -0.01341,0.06324 -0.03516,0.08496 h 0.215332 0.0015 0.0015 l 0.0015,0.0015 h 0.0015 l 0.0015,0.0015 h 0.0015 v 0.0015 l 0.0015,0.0015 v 0.0015 l 0.0015,0.0015 v 0.0015 0.0015 15.1069338 0.00146 0.00146 l -0.0015,0.00146 v 0.00146 l -0.0015,0.00146 -0.0015,0.00146 h -0.0015 v 0.00146 h -0.0015 -0.0015 v 0.00146 h -0.0015 -0.0015 -0.191895 c 0.0058,0.014123 0.0088,0.029143 0.0088,0.04541 v 0.1552734 c 0,0.066548 -0.05358,0.1201172 -0.120117,0.1201172 h -0.06592 v 0.020508 a 68.835687,18.587533 0 0 0 -8.802246,4.8925783 c -0.131146,0.1079292 -0.25256,0.2164039 -0.376465,0.3251953 a 68.835687,18.587533 0 0 0 -1.36084,1.36962895 c -0.380251,0.4579575 -0.696862,0.92296595 -0.947754,1.39306645 a 68.835687,18.587533 0 0 0 -0.310547,0.6679688 c -0.218727,0.5527081 -0.345157,1.1124523 -0.377929,1.6787109 a 68.835687,18.587533 0 0 0 -0.05566,0.2504883 68.835687,18.587533 0 0 0 0.04248,0.1918946 c 0.01854,0.5933076 0.154724,1.1785115 0.383789,1.7563477 a 68.835687,18.587533 0 0 0 0.209473,0.4760742 c 0.256541,0.5167858 0.597539,1.0268745 1.010742,1.5292969 a 68.835687,18.587533 0 0 0 0.764648,0.8393555 c 0.174899,0.173926 0.385907,0.3436831 0.578614,0.515625 a 68.835687,18.587533 0 0 0 1.26416,1.1249997 z" '+
              'transform="translate(53.664 66.605) scale(1.111111 -1.111111)" />'+
            '<path id="hex-logo-front-center-path" '+
              'd="m -0.14053032,-12.664394 c -0.04443,-0.0045 -0.0791016,-0.04224 -0.0791016,-0.08789 v -0.01465 c 0,-0.0065 1.4484e-4,-0.01296 0.001465,-0.01904 h -0.001465 -0.001465 l -0.001465,-0.0015 h -0.001465 -0.001465 v -0.0015 h -0.001465 v -0.0015 h -0.001465 v -0.0015 h -0.001465 v -0.0015 -0.0015 l -0.001465,-0.0015 v -0.0015 -14.610352 h -0.0351563 -0.001465 -0.001465 -0.001465 l -0.001465,-0.0015 h -0.001465 l -0.001465,-0.0015 -0.001465,-0.0015 v -0.0015 l -0.001465,-0.0015 v -0.0015 -0.0015 -0.0015 -0.587402 -0.0015 -0.0015 -0.0015 h 0.001465 v -0.0015 -0.0015 h 0.001465 v -0.0015 l 0.001465,-0.0015 h 0.001465 l 0.001465,-0.0015 h 0.001465 0.001465 0.001465 0.26806641 C 9.7273288,-29.353812 20.445299,-30.0975 31.713963,-30.0975 c 10.284931,0 20.10588,0.62314 29.137207,1.746094 h 0.128907 c 0.0089,0 0.01711,0.0036 0.02344,0.0088 0.0066,0.0066 0.01318,0.01769 0.01318,0.02783 v 0.117187 h 0.375 0.0015 0.0015 l 0.0015,0.0015 h 0.0015 l 0.0015,0.0015 h 0.0015 l 0.0015,0.0015 v 0.0015 l 0.0015,0.0015 v 0.0015 0.0015 0.0015 15.106934 0.0015 0.0015 0.0015 l -0.0015,0.0015 v 0.0015 h -0.0015 v 0.0015 h -0.0015 l -0.0015,0.0015 h -0.0015 l -0.0015,0.0015 h -0.0015 -0.0015 -0.495117 c 5.11e-4,7.39e-4 0.0025,0.0036 0.0029,0.0044 0.0022,0.0048 0.0029,0.01028 0.0029,0.01611 v 0.0044 c 0,0.0203 -0.01633,0.03662 -0.03662,0.03662 h -0.02197 c -0.0013,0 -0.0046,-6e-5 -0.0059,0 h -0.0015 c -7.87e-4,-1.6e-4 -0.0036,-0.0012 -0.0044,-0.0015 -0.0048,-0.0019 -0.0092,-0.0052 -0.01318,-0.0088 a 68.835687,18.587533 0 0 0 -29.12389,-1.746626 68.835687,18.587533 0 0 0 -31.69336047,2.087403 v -0.0029 c -0.01323824,0.008 -0.02876914,0.01318 -0.04541016,0.01318 h -0.08789062 c -0.003037,0 -0.005827,3e-4 -0.008789,0 z" '+
              'transform="translate(53.664 66.605) scale(1.111111 -1.111111)" />'+
            '<path id="hex-logo-front-right-path" '+
              'd="m 96.219824,10.299962 a 68.835687,18.587533 0 0 0 0.544922,-0.47168 C 97.227067,9.466488 97.653745,9.1006965 98.03623,8.7296491 a 68.835687,18.587533 0 0 0 0.552246,-0.5742187 c 0.49376,-0.545699 0.920428,-1.0978433 1.229004,-1.6611329 0.46969,-0.8574034 0.71631,-1.7345168 0.71631,-2.6279297 0,-0.1660474 -0.009,-0.3315911 -0.0249,-0.4965821 -0.0766,-0.7774693 -0.33307,-1.5418886 -0.757328,-2.2924805 A 68.835687,18.587533 0 0 0 99.591894,0.8268169 c -0.405573,-0.65633568 -0.928656,-1.30110537 -1.584961,-1.932129 a 68.835687,18.587533 0 0 0 -1.133789,-0.9433594 c -0.330378,-0.262017 -0.670557,-0.5226896 -1.042969,-0.7792969 A 68.835687,18.587533 0 0 0 85.70078,-7.7000388 v -0.00439 h -0.02344 c -0.0026,0 -0.0048,2.55e-4 -0.0073,0 -0.03776,-0.00381 -0.06736,-0.035902 -0.06738,-0.074707 v -0.064453 h -0.262207 -0.0015 -0.0015 l -0.0015,-0.00146 h -0.0015 l -0.0015,-0.00146 -0.0015,-0.00146 -0.0015,-0.00146 v -0.00146 h -0.0015 v -0.00146 -0.00146 -0.00146 -15.1069342 -0.0015 -0.0015 -0.0015 l 0.0015,-0.0015 0.0015,-0.0015 v -0.0015 h 0.0015 v -0.0015 h 0.0015 0.0015 v -0.0015 h 0.0015 0.0015 0.0015 0.188965 v -0.386719 c 0,-0.04139 0.03331,-0.07471 0.07471,-0.07471 h 0.06885 c 0.0098,0 0.01924,0.0024 0.02783,0.0059 v -0.01025 c 15.990642,4.646971 26.024422,11.327291 26.024422,18.7529303 0,5.61234702 -5.80178,10.7819733 -15.505378,14.9868167 z" '+
              'transform="translate(53.664 66.605) scale(1.111111 -1.111111)" />'+
            '<path id="hex-logo-back-arm-path" '+
              'd="M 31.78867 22.978185 A 36.49649 4.3751999 0.02299924 0 1 24.19199 22.88297 L 24.19199 22.881505 C 15.689317 22.639544 7.5453158 21.983517 0.0015595313 20.940587 L 0.0015595313 20.939122 L 9.4687502e-05 20.939122 C -0.018007081 20.939122 -0.033105041 20.92917 -0.040920939 20.91422 L -0.23281547 20.91422 L -0.23428032 20.91422 L -0.23574516 20.91422 L -0.23721001 20.912755 L -0.23867485 20.912755 L -0.23867485 20.91129 L -0.24013969 20.91129 L -0.24160454 20.909825 L -0.24160454 20.90836 L -0.24306938 20.90836 L -0.24306938 20.906896 L -0.24306938 20.905431 L -0.24453422 20.903966 L -0.24453422 20.902501 L -0.24453422 15.740391 L -0.24453422 15.738927 L -0.24453422 15.737462 L -0.24306938 15.735997 L -0.24306938 15.734532 L -0.24160454 15.733067 L -0.24160454 15.731602 L -0.24013969 15.731602 L -0.24013969 15.730138 L -0.23867485 15.730138 L -0.23867485 15.728673 L -0.23721001 15.728673 L -0.23574516 15.728673 L -0.23428032 15.728673 L -0.23281547 15.728673 L -0.081936565 15.728673 C -0.081984002 15.727458 -0.081936565 15.725508 -0.081936565 15.724278 L -0.081936565 15.680333 C -0.081936565 15.639757 -0.055803751 15.607091 -0.023342813 15.607091 C -0.014428007 15.607091 -0.0059904836 15.61 0.0015595313 15.614415 L 0.0015595313 15.595372 C 9.6903339 16.975292 20.451835 17.701817 31.712498 17.701817 C 41.95677 17.701817 51.805936 17.091988 60.814549 15.941075 C 60.821238 15.933728 60.831617 15.929356 60.842381 15.929356 L 60.884862 15.929356 C 60.90515 15.929356 60.921483 15.945689 60.921483 15.965977 L 60.921483 16.030431 L 61.057713 16.030431 L 61.059178 16.030431 L 61.060643 16.030431 L 61.062108 16.031895 L 61.063573 16.031895 L 61.065038 16.03336 L 61.066502 16.034825 L 61.066502 16.03629 L 61.067967 16.03629 L 61.067967 16.037755 L 61.067967 16.03922 L 61.069432 16.040684 L 61.069432 16.042149 L 61.069432 21.204259 L 61.069432 21.205724 L 61.067967 21.207188 L 61.067967 21.208653 L 61.067967 21.210118 L 61.066502 21.211583 L 61.065038 21.213048 L 61.065038 21.214513 L 61.063573 21.214513 L 61.062108 21.214513 L 61.062108 21.215978 L 61.060643 21.215978 L 61.059178 21.215978 L 61.057713 21.215978 L 60.906834 21.215978 C 60.907439 21.218624 60.908299 21.221932 60.908299 21.224767 C 60.908299 21.245055 60.891966 21.261388 60.871678 21.261388 L 60.862889 21.261388 L 60.862889 21.276036 C 54.045352 22.124921 46.77488 22.665522 39.234471 22.881505 L 39.235936 22.88297 L 39.235936 22.884435 L 39.2374 22.885899 A 36.49649 4.3751999 0.02299924 0 1 31.78867 22.978185 z" '+
              'transform="translate(53.664 66.605) scale(1.111111 -1.111111)" />'+
            '<path id="hex-logo-left-person" '+
              'd="M6.117 0H73.387V6.875C55.656 8.297 53.664 9.719 53.664 26.57V105.641C53.664 122.496 55.645 123.371 73.387 125.137V132.012H6.117V125.137C23.629 123.441 25.988 122.566 25.988 105.641V26.57C25.988 9.648 23.93 8.23 6.117 6.875Z" />'+
            '<path id="hex-logo-right-person" '+
              'd="M101.336 0H168.84V6.875C150.57 8.5 148.887 9.648 148.887 26.57V105.641C148.887 122.566 150.801 123.574 168.84 125.137V132.012H101.336V125.137C119.754 123.105 121.293 122.566 121.293 105.641V26.57C121.293 9.719 118.922 8.43 101.336 6.875Z" />'+
          '</defs>'+ 
          '<g class="hex-logo-build" transform="translate(370 225) scale(1.4623)">'+
            '<use class="hex-logo-body-layer" href="#hex-logo-left-person" />'+
            '<use class="hex-logo-body-layer" href="#hex-logo-right-person" />'+
            '<g class="hex-logo-front-left-layer" mask="url(#hex-logo-front-left-mask)">'+
              '<use href="#hex-logo-front-left-path" />'+
            '</g>'+
            '<g class="hex-logo-front-center-layer" mask="url(#hex-logo-front-center-mask)">'+
              '<use href="#hex-logo-front-center-path" />'+
            '</g>'+
            '<g class="hex-logo-front-right-layer" clip-path="url(#hex-logo-front-right-clip)">'+
              '<use href="#hex-logo-front-right-path" />'+
            '</g>'+
            '<g class="hex-logo-back-arm-layer" mask="url(#hex-logo-back-arm-mask)">'+
              '<use href="#hex-logo-back-arm-path" />'+
            '</g>'+
            '<circle class="hex-logo-front-hand" cx="88.902" cy="69.871" r="17.688" />'+
            '<circle class="hex-logo-back-hand" cx="88.902" cy="34.5" r="10.703" />'+
          '</g>'+ 
          '<g class="hex-logo-company-name">'+
            '<image x="288" y="447" width="424" height="37.2" '+
              'preserveAspectRatio="xMidYMid meet" '+
              'href="data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjxzdmcKICAgd2lkdGg9IjI1Mi4yMDMxMnB0IgogICBoZWlnaHQ9IjE1NS45NDE0MXB0IgogICB2aWV3Qm94PSIwIDEzMy44IDI1Mi4yMDMxMiAyMi4xNDE0IgogICB2ZXJzaW9uPSIxLjEiCiAgIGlkPSJzdmcyOCIKICAgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIgogICB4bWxuczpzdmc9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8ZGVmcwogICAgIGlkPSJkZWZzMzIiIC8+CiAgPHBhdGgKICAgICBmaWxsLXJ1bGU9Im5vbnplcm8iCiAgICAgZmlsbD0iIzFmMjc3NCIKICAgICBmaWxsLW9wYWNpdHk9IjEiCiAgICAgZD0ibSA5NC40Njg3NTIsNTkuOTQ1MzE0IHYgLTE1LjU5Mzc1IGMgOS42ODc0OTgsLTEuMzc4OTEgMjAuNDQ5MjE4LC0yLjEwOTM4IDMxLjcxMDkyOCwtMi4xMDkzOCAxMC4yNjU2MywwIDIwLjEyODkxLDAuNjEzMjggMjkuMTUyMzUsMS43Njk1MyB2IDI4LjgxMjUgYyAtNS42NTYyNSwwLjcxMDk0IC0xMS43MjY1NiwxLjIyMjY2IC0xOC4wOTM3NSwxLjUgMi45OTIxOSwtMi44OTQ1MyA0Ljg2MzI4LC02Ljk0NTMxIDQuODYzMjgsLTExLjQ0MTQgMCwtOC43ODkwNiAtNy4xMjg5MSwtMTUuOTE3OTcgLTE1LjkxNzk3LC0xNS45MTc5NyAtOC43OTI5NywwIC0xNS45MjE4Nyw3LjEyODkxIC0xNS45MjE4NywxNS45MTc5NyAwLDQuNDk2MDkgMS44NzEwOSw4LjU0Njg3IDQuODYzMjgsMTEuNDQxNCAtNy4zMzk4NSwtMC4zMjAzMSAtMTQuMjg5MDcsLTAuOTUzMTIgLTIwLjY1NjI0OCwtMS44Mzk4NCB6IG0gMTExLjcyMjY0OCw0LjY4NzUgYyAwLC01LjY0MDYzIC01Ljg1NTQ3LC0xMC44MzIwMyAtMTUuNjQ4NDMsLTE1LjA1MDc4IDIuODM1OTMsMi4wMjczNCA0LjQ1NzAzLDQuMjA3MDMgNC40NTcwMyw2LjQ5NjA5IDAsNC4zMjgxMyAtNS41NTQ2OSw4LjMwODU5IC0xNC44MzU5NCwxMS40NTcwMyB2IC00My42MjEwOSBjIDAsLTE1LjIzMDQ3IDEuNTE5NTMsLTE2LjI2MTcyIDE3Ljk2MDk0LC0xNy43MjY1NiBWIDRlLTYgaCAtNjAuNzUzOTEgdiA2LjE4NzUgYyAxNS44MjgxMywxLjM5ODQzIDE3Ljk2MDk0LDIuNTU4NTkgMTcuOTYwOTQsMTcuNzI2NTYgdiAxNC43NTc4MSBjIC02LjgyMDMxLC0wLjg1MTU2IC0xNC4wODk4NSwtMS4zOTA2MiAtMjEuNjI4OTEsLTEuNjA5MzcgMS4zMjAzMSwtMS42NDg0NCAyLjExMzI4LC0zLjczNDM4IDIuMTEzMjgsLTYuMDExNzIgMCwtNS4zMjAzMiAtNC4zMTY0LC05LjYzMjgyIC05LjYzMjgxLC05LjYzMjgyIC01LjMyMDMxLDAgLTkuNjM2NzIsNC4zMTI1IC05LjYzNjcyLDkuNjMyODIgMCwyLjI3NzM0IDAuNzkyOTcsNC4zNjMyOCAyLjExMzI4LDYuMDExNzIgLTguNTAzOSwwLjI0MjE4IC0xNi42NDg0MywwLjg5ODQzIC0yNC4xOTEzOTgsMS45NDE0IHYgLTE1LjA4OTg0IGMgMCwtMTUuMTY3OTcgMS43OTI5NywtMTYuNDQ1MzEgMTcuNzQ5OTk4LC0xNy43MjY1NiBWIDRlLTYgSCA1MS42NzU3ODIgdiA2LjE4NzUgYyAxNi4wMjczNCwxLjIyMjY1IDE3Ljg4NjcyLDIuNDk2MDkgMTcuODg2NzIsMTcuNzI2NTYgdiA0Mi42Njc5NyBjIC03LjY4NzUsLTIuOTg0MzggLTEyLjE5OTIyLC02LjYwMTU3IC0xMi4xOTkyMiwtMTAuNTAzOTEgMCwtMi4yODkwNiAxLjYyMTA5LC00LjQ2ODc1IDQuNDUzMTIsLTYuNDk2MDkgLTkuNzg5MDYsNC4yMTg3NSAtMTUuNjQ0NTMsOS40MTAxNSAtMTUuNjQ0NTMsMTUuMDUwNzggMCw3LjAxMTcyIDguOTM3NSwxMy4zNTU0NyAyMy4zOTA2MywxNy45NTMxMiB2IDEyLjQ4ODI4IGMgMCwxNS4yMzgyODYgLTIuMTI1LDE2LjAyMzQzNiAtMTcuODg2NzIsMTcuNTUwNzg2IHYgNi4xODc1IEggMTEyLjIxODc1IFYgMTEyLjYyNSBDIDk2LjI1MDAwMiwxMTEuMDM1MTUgOTQuNDY4NzUyLDExMC4yNSA5NC40Njg3NTIsOTUuMDc0MjE0IHYgLTcuMTA5MzcgYyA5LjcyNjU1OCwxLjMzNTk0IDIwLjQ0NTMwOCwyLjA3ODEyIDMxLjcxNDgzOCwyLjA3ODEyIDEwLjI4OTA2LDAgMjAuMTEzMjgsLTAuNjIxMDkgMjkuMTQ4NDQsLTEuNzQ2MDkgdiA2Ljc3NzM0IGMgMCwxNS4yMzgyODYgLTEuMzgyODEsMTUuNzIyNjU2IC0xNy45NjA5NCwxNy41NTA3ODYgdiA2LjE4NzUgSCAxOTguMTI1IHYgLTYuMTg3NSBjIC0xNi4yMzgyOCwtMS40MDYyNSAtMTcuOTYwOTQsLTIuMzEyNSAtMTcuOTYwOTQsLTE3LjU1MDc4NiB2IC0xMS42ODc1IGMgMTUuOTkyMTksLTQuNjQ4NDMgMjYuMDI3MzQsLTExLjMyODEyIDI2LjAyNzM0LC0xOC43NTM5IgogICAgIGlkPSJwYXRoMiIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDEuNDg0MzcyLDE1Mi44MTY0IDIuODQzNzUsLTE0Ljc4OTA2IGMgMC4wODIsLTAuMzU1NDcgMC4xMjUsLTAuNzY1NjMgMC4xMjUsLTEuMjMwNDcgMCwtMC43MTA5NCAtMC4xMzY3MiwtMS4zNDM3NSAtMC40MTAxNSwtMS44OTA2MiBoIDkuNzU3ODEgYyAtMC4zNTkzOCwwLjM5ODQzIC0wLjY2Nzk3LDAuODc4OSAtMC45Mjk2OSwxLjQzMzU5IC0wLjI2NTYyLDAuNTU0NjkgLTAuNDQ5MjIsMS4xMTcxOSAtMC41NTQ2OSwxLjY4MzU5IGwgLTEuMDQyOTcsNS40MTAxNiBoIDYuMTI4OTEgbCAxLjAzOTA2LC01LjQxMDE2IGMgMC4wODU5LC0wLjM1NTQ3IDAuMTI4OTEsLTAuNzY1NjIgMC4xMjg5MSwtMS4yMjY1NiAwLC0wLjcxNDg0IC0wLjEzNjcyLC0xLjM0Mzc1IC0wLjQxMDE2LC0xLjg5MDYyIGggOS43NTc4MiBjIC0wLjM1OTM4LDAuMzk4NDMgLTAuNjY3OTcsMC44Nzg5IC0wLjkzMzYsMS40Mzc1IC0wLjI2MTcyLDAuNTU0NjggLTAuNDQ1MzEsMS4xMTcxOCAtMC41NTA3OCwxLjY4MzU5IGwgLTIuODQzNzUsMTQuNzg5MDYgYyAtMC4wODIsMC4zNTkzOCAtMC4xMjUsMC43Njk1MyAtMC4xMjUsMS4yMzA0NyAwLDAuNzE0ODQgMC4xMzY3MiwxLjM0NzY2IDAuNDEwMTYsMS44OTQ1MyBoIC05Ljc1NzgyIGMgMC4zNTU0NywtMC40MDIzNCAwLjY2Nzk3LC0wLjg4MjgxIDAuOTI5NjksLTEuNDQxNCAwLjI2MTcyLC0wLjU2MjUgMC40NDkyMiwtMS4xMjUgMC41NTQ2OSwtMS42OTUzMiBsIDEuMTM2NzIsLTUuODk4NDMgaCAtNi4xMjg5MSBsIC0xLjEzNjcyLDUuODk4NDMgYyAtMC4wODIsMC4zNTU0NyAtMC4xMjUsMC43Njk1MyAtMC4xMjUsMS4yMzQzOCAwLDAuNzE4NzUgMC4xMzY3MiwxLjM1MTU2IDAuNDEwMTYsMS45MDIzNCBIIDJlLTYgYyAwLjI3MzQzLC0wLjMzNTk0IDAuNDcyNjUsLTAuNjIxMDkgMC41OTc2NSwtMC44NTE1NiAwLjQ0NTMyLC0wLjczODI4IDAuNzM4MjgsLTEuNDkyMTkgMC44ODY3MiwtMi4yNzM0NCIKICAgICBpZD0icGF0aDQiIC8+CiAgPHBhdGgKICAgICBmaWxsLXJ1bGU9Im5vbnplcm8iCiAgICAgZmlsbD0iIzFmMjc3NCIKICAgICBmaWxsLW9wYWNpdHk9IjEiCiAgICAgZD0ibSAzNi41MzkwNjIsMTQ1LjA0Mjk2IC0xLjE2Nzk3LDYuMTI4OTEgYyAtMC4wNDMsMC4xNjc5NyAtMC4wNjI1LDAuMzk4NDQgLTAuMDYyNSwwLjY5NTMxIDAsMC43NTc4MiAwLjUxNTYzLDEuMTM2NzIgMS41NDY4OCwxLjEzNjcyIGggMi4xNDg0MyBjIDAuNjcxODgsMCAxLjE3MTg4LC0wLjE1MjM0IDEuNDk2MSwtMC40NTcwMyAwLjMyODEyLC0wLjMwODU5IDAuNTU0NjgsLTAuNzk2ODcgMC42ODM1OSwtMS40NzI2NiBsIDEuMTAxNTYsLTUuODA4NTkgYyAwLjAyMzQsLTAuMTI1IDAuMDM5MSwtMC4yNTc4MSAwLjA0NjksLTAuMzk0NTMgMC4wMTE3LC0wLjEzNjcyIDAuMDE5NSwtMC4yMzgyOCAwLjAxOTUsLTAuMzAwNzggMCwtMC44Mzk4NSAtMC42MDE1NiwtMS4yNjE3MiAtMS44MDA3OCwtMS4yNjE3MiBoIC0xLjgzMjAzIGMgLTEuMTk5MjIsMCAtMS45MjU3OCwwLjU3ODEyIC0yLjE3OTY5LDEuNzM0MzcgbSAtMS40ODQzOCwtNC42NzE4NyBoIDEwLjA0Mjk3IGMgMS42NDA2MywwIDIuODUxNTcsMC4yMzA0NyAzLjYzMjgyLDAuNjk1MzEgMC45MDIzNCwwLjU0Mjk3IDEuMzU1NDYsMS40NTcwMyAxLjM1NTQ2LDIuNzM4MjggMCwwLjI3NzM1IC0wLjAwOCwwLjQ5MjE5IC0wLjAzMTIsMC42NDg0NCAtMC4wMTk1LDAuMTU2MjUgLTAuMDYyNSwwLjQzMzU5IC0wLjEyNSwwLjgzNTk0IGwgLTEuMTk5MjEsNi4xNzU3OCBjIC0wLjU3MDMyLDIuOTg0MzcgLTIuMzQ3NjYsNC40NzY1NiAtNS4zMzU5NCw0LjQ3NjU2IGggLTEwLjY0NDUzIGMgLTEuNzA3MDMsMCAtMi45NDkyMiwtMC4yMDMxMiAtMy43MjY1NywtMC42MDE1NiAtMC45OTIxOCwtMC41MDM5MSAtMS40ODQzNywtMS40MTc5NyAtMS40ODQzNywtMi43MzgyOCB2IC0wLjQ5MjE5IGMgMCwtMC4xMzY3MiAwLjA0MywtMC40MDIzNCAwLjEyNSwtMC44MDA3OCBsIDEuMjY1NjIsLTYuNTg5ODQgYyAwLjI1LC0xLjIzODI5IDAuODc4OTEsLTIuMjczNDQgMS44Nzg5MSwtMy4xMDU0NyAxLC0wLjgyODEzIDIuMTI4OTEsLTEuMjQyMTkgMy4zOTA2MywtMS4yNDIxOSB6IG0gMCwwIgogICAgIGlkPSJwYXRoNiIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDUyLjI2NTYyMiwxNTIuMzc4OSAyLjU4OTg1LC0xMy41NjI1IGMgMC4wODU5LC0wLjM5ODQ0IDAuMTY3OTYsLTAuODEyNSAwLjI1MzksLTEuMjQ2MDkgMC4wODIsLTAuNDI5NjkgMC4xMjUsLTAuODU1NDcgMC4xMjUsLTEuMjczNDQgMCwtMC40NjQ4NCAtMC4wODIsLTAuOTI1NzggLTAuMjUzOSwtMS4zOTA2MiBoIDguMjQ2MDkgbCAtMi4xMTcxOSwxMS4wNTQ2OCA0LjY0MDYzLC0zLjMxNjQgYyAwLjQ0NTMxLC0wLjMzNTk0IDAuODEyNSwtMC42NzU3OCAxLjEwNTQ3LC0xLjAxMTcyIDAuMzc4OSwtMC40NDE0MSAwLjYwOTM3LC0wLjg1OTM4IDAuNjk1MzEsLTEuMjYxNzIgaCA3LjA0Mjk3IGMgLTEuMDkzNzUsMC40MjE4NyAtMi4xMTcxOSwwLjkyNTc4IC0zLjA2MjUsMS41MTU2MiAtMC43NTc4MiwwLjQ2NDg1IC0xLjcwMzEzLDEuMTM2NzIgLTIuODM5ODUsMi4wMTk1NCBsIDMuNDcyNjYsOS4wOTc2NSBjIDAuMzk4NDQsMS4xMTcxOSAwLjk3NjU2LDIuMDkzNzUgMS43MzQzNywyLjkzNzUgaCAtOS40NDE0IGwgLTIuNDMzNiwtNy4yNjU2MiAtMS42NzE4NywxLjEzNjcyIC0wLjQxMDE2LDIuMjEwOTMgYyAtMC4xMjg5LDAuNTcwMzIgLTAuMjIyNjUsMS4wMzkwNyAtMC4yODUxNSwxLjQwNjI1IC0wLjA2MjUsMC4zNjcxOSAtMC4wOTM3LDAuNzQyMTkgLTAuMDkzNywxLjEyMTEgMCwwLjQ2MDkzIDAuMDgyLDAuOTI1NzggMC4yNSwxLjM5MDYyIGggLTguODcxMSBjIDAuMTI1LC0wLjE0ODQ0IDAuMjE4NzUsLTAuMjg1MTUgMC4yODEyNSwtMC40MTAxNSAwLjQ0MTQxLC0wLjc3NzM1IDAuNzg5MDcsLTEuODMyMDQgMS4wNDI5NywtMy4xNTIzNSIKICAgICBpZD0icGF0aDgiIC8+CiAgPHBhdGgKICAgICBmaWxsLXJ1bGU9Im5vbnplcm8iCiAgICAgZmlsbD0iIzFmMjc3NCIKICAgICBmaWxsLW9wYWNpdHk9IjEiCiAgICAgZD0ibSA3Ni4yMDMxMjIsMTUwLjUzOTA2IDEuMTk5MjIsLTYuMjUzOTEgYyAwLjE2Nzk3LC0wLjk0NTMxIDAuMjY5NTMsLTEuNTI3MzQgMC4zMDA3OCwtMS43MzQzNyAwLjAzMTIsLTAuMjEwOTQgMC4wNTA4LC0wLjQ3NjU3IDAuMDUwOCwtMC43ODkwNyAwLC0wLjU1MDc4IC0wLjA3NDIsLTEuMDExNzEgLTAuMjIyNjUsLTEuMzkwNjIgaCA4LjI0MjE4IGwgLTIuMDE5NTMsMTAuNTQ2ODcgYyAtMC4wODU5LDAuNDY0ODUgLTAuMTI4OSwwLjc4MTI1IC0wLjEyODksMC45NDkyMiAwLDAuMzk4NDQgMC4xMDE1NiwwLjY4NzUgMC4zMDA3OCwwLjg2NzE5IDAuMTk5MjIsMC4xNzk2OSAwLjU2MjUsMC4yNjk1MyAxLjA4OTg0LDAuMjY5NTMgaCAxLjgzMjAzIGMgMC43MzQzOCwwIDEuMjUzOTEsLTAuMTI4OSAxLjU0Njg4LC0wLjM3ODkgMC4yOTI5NywtMC4yNTM5MSAwLjUxNTYyLC0wLjc1NzgyIDAuNjY0MDYsLTEuNTE1NjMgbCAxLjMyNDIyLC02LjgyNDIyIGMgMC4xNzE4NywtMC45NDUzMSAwLjI2OTUzLC0xLjUyNzM0IDAuMzAwNzgsLTEuNzM0MzcgMC4wMzEyLC0wLjIxMDk0IDAuMDQ2OSwtMC40NzY1NyAwLjA0NjksLTAuNzg5MDcgMCwtMC4yMTA5MyAtMC4wMTU2LC0wLjQzNzUgLTAuMDQ2OSwtMC42Nzk2OCAtMC4wMzEyLC0wLjI0MjE5IC0wLjA4OTgsLTAuNDgwNDcgLTAuMTcxODcsLTAuNzEwOTQgaCA4LjI0MjE4IGwgLTIuMjQyMTgsMTEuNjUyMzQgYyAtMC4xMjUsMC41NzAzMiAtMC4yMTA5NCwwLjk5MjE5IC0wLjI1MzkxLDEuMjY1NjMgLTAuMTA1NDcsMC41MjM0NCAtMC4xNTYyNSwwLjk0NTMxIC0wLjE1NjI1LDEuMjYxNzIgMCwwLjI5Njg3IDAuMDE1NiwwLjUxMTcyIDAuMDQ2OSwwLjY0ODQzIDAuMDMxMiwwLjEzNjcyIDAuMTA5MzgsMC4zODI4MiAwLjIzODI5LDAuNzQyMTkgaCAtNy4yMDMxMyBsIC0wLjAzMTIsLTEuNDUzMTIgYyAtMC4zNzg5MSwwLjYwOTM3IC0wLjgzMjAzLDEuMDE5NTMgLTEuMzU1NDcsMS4yMzA0NyAtMC4zODI4MSwwLjE0ODQzIC0wLjk3MjY1LDAuMjIyNjUgLTEuNzY5NTMsMC4yMjI2NSBoIC01Ljg3NSBjIC0xLjUzOTA2LDAgLTIuNjIxMDksLTAuMjUzOSAtMy4yNTM5MSwtMC43NTc4MSAtMC42MzI4MSwtMC41MDc4MSAtMC45NDkyMSwtMS4zMTY0MSAtMC45NDkyMSwtMi40MzM1OSAwLC0wLjU2NjQxIDAuMDg1OSwtMS4zMDQ2OSAwLjI1MzksLTIuMjEwOTQiCiAgICAgaWQ9InBhdGgxMCIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDEwMS4wMjczNCwxNTIuMzcxMDkgMS41NDY4OCwtOC4wODU5NCBjIDAuMTcxODcsLTAuOTQ1MzEgMC4yNjk1MywtMS41MjczNCAwLjMwMDc4LC0xLjczNDM3IDAuMDMxMiwtMC4yMTA5NCAwLjA0NjksLTAuNDc2NTcgMC4wNDY5LC0wLjc4OTA3IDAsLTAuNTUwNzggLTAuMDc0MiwtMS4wMTE3MSAtMC4yMjI2NSwtMS4zOTA2MiBoIDcuNTUwNzggbCAtMC4zMTY0MSwyLjU1ODU5IGMgMC41MjczNCwtMS4wMTE3MiAxLjEyMTA5LC0xLjY5MTQgMS43ODEyNSwtMi4wMzkwNiAwLjY2Nzk3LC0wLjM0NzY2IDEuNTc4MTMsLTAuNTE5NTMgMi43MzQzOCwtMC41MTk1MyBoIDMuODIwMzEgbCAtMS4wMDc4MSw1LjE0ODQ0IGMgLTAuMzE2NDEsLTAuMzU5MzggLTAuNzIyNjYsLTAuNjAxNTcgLTEuMjE4NzUsLTAuNzI2NTcgLTAuNDkyMTksLTAuMTI4OSAtMS4wODU5NCwtMC4xOTE0IC0xLjc4NTE2LC0wLjE5MTQgaCAtMS41NDY4OCBjIC0wLjc3NzM0LDAgLTEuNDQxNCwwLjIwMzEyIC0xLjk4ODI4LDAuNjAxNTYgLTAuNTQ2ODcsMC4zOTg0NCAtMC44OTQ1MywwLjk4MDQ3IC0xLjA0Mjk3LDEuNzM4MjggbCAtMC45NzY1Niw1LjA4MjAzIGMgLTAuMTcxODcsMC45NDkyMiAtMC4yNjk1MywxLjUyNzM1IC0wLjMwMDc4LDEuNzM4MjggLTAuMDMxMiwwLjIxMDk0IC0wLjA0NjksMC40NzI2NiAtMC4wNDY5LDAuNzg5MDcgMCwwLjUwNzgxIDAuMDcwMywwLjk2ODc1IDAuMjE4NzUsMS4zOTA2MiBoIC04Ljg3NDk5OCBjIDAuMjczNDMsLTAuMzU5MzcgMC40ODQzNjgsLTAuNzI2NTYgMC42MzI4MDgsLTEuMTA1NDcgMC4yNzM0NCwtMC42OTUzMSAwLjUwNzgxLC0xLjUxNTYyIDAuNjk1MzEsLTIuNDY0ODQiCiAgICAgaWQ9InBhdGgxMiIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDEzMC4yNjk1MywxMzQuOTA2MjUgLTAuNzU3ODEsMy45NDkyMSBoIC03LjY0MDYzIGwgMC43NTc4MSwtMy45NDkyMSB6IG0gLTEwLjk4ODI4LDE3LjQ3MjY1IDEuNTQ2ODcsLTguMDcwMzEgYyAwLjE2Nzk3LC0wLjk0NTMxIDAuMjY1NjMsLTEuNTIzNDQgMC4zMDA3OCwtMS43MzA0NyAwLjAzMTIsLTAuMjEwOTQgMC4wNDY5LC0wLjQ3MjY2IDAuMDQ2OSwtMC43ODkwNiAwLC0wLjU0Njg4IC0wLjA3NDIsLTEuMDA3ODEgLTAuMjIyNjYsLTEuMzg2NzIgaCA4LjI3MzQ0IGwgLTIuMjM4MjgsMTEuNjI4OTEgYyAtMC4xMjg5MSwwLjU3MDMxIC0wLjIxNDg1LDAuOTg4MjggLTAuMjUzOTEsMS4yNjE3MSAtMC4xMDU0NywwLjUyMzQ0IC0wLjE2MDE1LDAuOTQ1MzIgLTAuMTYwMTUsMS4yNjE3MiAwLDAuMjkyOTcgMC4wMTU2LDAuNTA3ODIgMC4wNDY5LDAuNjQ0NTMgMC4wMzUyLDAuMTM2NzIgMC4xMTMyOCwwLjM4MjgyIDAuMjM4MjgsMC43NDIxOSBoIC04LjkwNjI1IGMgMC4yNzM0NCwtMC4zNzg5IDAuNDg0MzgsLTAuNzU3ODEgMC42MzI4MSwtMS4xMzY3MiAwLjI3MzQ0LC0wLjY5MTQgMC41MDM5MSwtMS41IDAuNjk1MzIsLTIuNDI1NzgiCiAgICAgaWQ9InBhdGgxNCIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDEzMC44Mzk4NCwxNTIuMzc4OSAyLjU4OTg0LC0xMy41NjI1IGMgMC4wODIsLTAuMzk4NDQgMC4xNjc5NywtMC44MTI1IDAuMjUzOTEsLTEuMjQ2MDkgMC4wODIsLTAuNDI5NjkgMC4xMjUsLTAuODU1NDcgMC4xMjUsLTEuMjczNDQgMCwtMC40NjQ4NCAtMC4wODIsLTAuOTI1NzggLTAuMjUzOTEsLTEuMzkwNjIgaCA4LjI0MjE5IGwgLTIuMTEzMjgsMTEuMDU0NjggNC42NDA2MywtMy4zMTY0IGMgMC40NDE0LC0wLjMzNTk0IDAuODA4NTksLTAuNjc1NzggMS4xMDU0NiwtMS4wMTE3MiAwLjM3ODkxLC0wLjQ0MTQxIDAuNjA5MzgsLTAuODU5MzggMC42OTUzMiwtMS4yNjE3MiBoIDcuMDQyOTcgYyAtMS4wOTc2NiwwLjQyMTg3IC0yLjExNzE5LDAuOTI1NzggLTMuMDYyNSwxLjUxNTYyIC0wLjc1NzgyLDAuNDY0ODUgLTEuNzA3MDQsMS4xMzY3MiAtMi44NDM3NSwyLjAxOTU0IGwgMy40NzI2NSw5LjA5NzY1IGMgMC40MDIzNSwxLjExNzE5IDAuOTgwNDcsMi4wOTM3NSAxLjczODI4LDIuOTM3NSBoIC05LjQ0NTMxIGwgLTIuNDI5NjksLTcuMjY1NjIgLTEuNjcxODcsMS4xMzY3MiAtMC40MTQwNiwyLjIxMDkzIGMgLTAuMTI1LDAuNTcwMzIgLTAuMjE4NzUsMS4wMzkwNyAtMC4yODEyNSwxLjQwNjI1IC0wLjA2NjQsMC4zNjcxOSAtMC4wOTc3LDAuNzQyMTkgLTAuMDk3NywxLjEyMTEgMCwwLjQ2MDkzIDAuMDg1OSwwLjkyNTc4IDAuMjUzOTEsMS4zOTA2MiBoIC04Ljg3NSBjIDAuMTI4OSwtMC4xNDg0NCAwLjIyMjY1LC0wLjI4NTE1IDAuMjg1MTUsLTAuNDEwMTUgMC40NDE0MSwtMC43NzczNSAwLjc4OTA2LC0xLjgzMjA0IDEuMDQyOTcsLTMuMTUyMzUiCiAgICAgaWQ9InBhdGgxNiIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJtIDE1NC43NzczNCwxNTAuNTM5MDYgMS4xOTkyMiwtNi4yNTM5MSBjIDAuMTY3OTcsLTAuOTQ1MzEgMC4yNjk1MywtMS41MjczNCAwLjMwMDc4LC0xLjczNDM3IDAuMDMxMiwtMC4yMTA5NCAwLjA0NjksLTAuNDc2NTcgMC4wNDY5LC0wLjc4OTA3IDAsLTAuNTUwNzggLTAuMDc0MiwtMS4wMTE3MSAtMC4yMTg3NSwtMS4zOTA2MiBoIDguMjQyMTggbCAtMi4wMjM0MywxMC41NDY4NyBjIC0wLjA4NTksMC40NjQ4NSAtMC4xMjUsMC43ODEyNSAtMC4xMjUsMC45NDkyMiAwLDAuMzk4NDQgMC4wOTc2LDAuNjg3NSAwLjMwMDc4LDAuODY3MTkgMC4xOTkyMiwwLjE3OTY5IDAuNTYyNSwwLjI2OTUzIDEuMDg5ODQsMC4yNjk1MyBoIDEuODMyMDMgYyAwLjczNDM4LDAgMS4yNSwtMC4xMjg5IDEuNTQ2ODgsLTAuMzc4OSAwLjI5Mjk3LC0wLjI1MzkxIDAuNTE1NjIsLTAuNzU3ODIgMC42NjQwNiwtMS41MTU2MyBsIDEuMzI0MjIsLTYuODI0MjIgYyAwLjE2Nzk3LC0wLjk0NTMxIDAuMjY5NTMsLTEuNTI3MzQgMC4zMDA3OCwtMS43MzQzNyAwLjAzMTIsLTAuMjEwOTQgMC4wNDY5LC0wLjQ3NjU3IDAuMDQ2OSwtMC43ODkwNyAwLC0wLjIxMDkzIC0wLjAxNTYsLTAuNDM3NSAtMC4wNDY5LC0wLjY3OTY4IC0wLjAzMTIsLTAuMjQyMTkgLTAuMDg5OCwtMC40ODA0NyAtMC4xNzE4OCwtMC43MTA5NCBoIDguMjM4MjkgbCAtMi4yMzgyOSwxMS42NTIzNCBjIC0wLjEyODksMC41NzAzMiAtMC4yMTA5MywwLjk5MjE5IC0wLjI1MzksMS4yNjU2MyAtMC4xMDU0NywwLjUyMzQ0IC0wLjE2MDE2LDAuOTQ1MzEgLTAuMTYwMTYsMS4yNjE3MiAwLDAuMjk2ODcgMC4wMTU2LDAuNTExNzIgMC4wNDY5LDAuNjQ4NDMgMC4wMzUxLDAuMTM2NzIgMC4xMTMyOCwwLjM4MjgyIDAuMjM4MjgsMC43NDIxOSBoIC03LjE5OTIyIGwgLTAuMDMxMiwtMS40NTMxMiBjIC0wLjM3ODkxLDAuNjA5MzcgLTAuODMyMDMsMS4wMTk1MyAtMS4zNTkzOCwxLjIzMDQ3IC0wLjM3ODksMC4xNDg0MyAtMC45Njg3NSwwLjIyMjY1IC0xLjc2OTUzLDAuMjIyNjUgaCAtNS44NzExOCBjIC0xLjUzOTA2LDAgLTIuNjIxMDksLTAuMjUzOSAtMy4yNTM5MSwtMC43NTc4MSAtMC42MzI4MSwtMC41MDc4MSAtMC45NDkyMiwtMS4zMTY0MSAtMC45NDkyMiwtMi40MzM1OSAwLC0wLjU2NjQxIDAuMDg1OSwtMS4zMDQ2OSAwLjI1MzkxLC0yLjIxMDk0IgogICAgIGlkPSJwYXRoMTgiIC8+CiAgPHBhdGgKICAgICBmaWxsLXJ1bGU9Im5vbnplcm8iCiAgICAgZmlsbD0iIzFmMjc3NCIKICAgICBmaWxsLW9wYWNpdHk9IjEiCiAgICAgZD0ibSAxOTMuMjEwOTMsMTQyLjEyNSAtMC43NTc4MSwzLjk0NTMxIEggMTgxLjI0MjE4IEwgMTgyLDE0Mi4xMjUgWiBtIDAsMCIKICAgICBpZD0icGF0aDIwIiAvPgogIDxwYXRoCiAgICAgZmlsbC1ydWxlPSJub256ZXJvIgogICAgIGZpbGw9IiMxZjI3NzQiCiAgICAgZmlsbC1vcGFjaXR5PSIxIgogICAgIGQ9Im0gMTk1Ljc2OTUzLDE1Mi44MTY0IDIuODQzNzUsLTE0Ljc4OTA2IGMgMC4wODIsLTAuMzU1NDcgMC4xMjUsLTAuNzY1NjMgMC4xMjUsLTEuMjMwNDcgMCwtMC43MTA5NCAtMC4xMzY3MiwtMS4zNDM3NSAtMC40MTAxNiwtMS44OTA2MiBoIDE4LjUzOTA2IGwgLTAuMTYwMTUsMy45ODA0NiBjIC0wLjQ4NDM4LC0wLjE5MTQgLTEuMDI3MzUsLTAuMzIwMzEgLTEuNjI1LC0wLjM5NDUzIC0wLjYwMTU2LC0wLjA3NDIgLTEuMjU3ODEsLTAuMTA5MzcgLTEuOTcyNjYsLTAuMTA5MzcgaCAtNi41NzAzMSBsIC0wLjk4MDQ3LDUuMDgyMDMgSCAyMTIgYyAwLjY3NTc4LDAgMS4yMjI2NSwtMC4wMjM0IDEuNjQ0NTMsLTAuMDc4MSAwLjQyMTg3LC0wLjA1MDggMC45MDYyNSwtMC4xODM1OSAxLjQ1MzEyLC0wLjM5NDUzIGwgLTAuODUxNTYsNC40NTMxMyBjIC0wLjI3NzM0LC0wLjIzMDQ3IC0wLjYwMTU2LC0wLjM4MjgxIC0wLjk4MDQ3LC0wLjQ1NzAzIC0wLjM3ODksLTAuMDc0MiAtMC44MjAzMSwtMC4xMDkzOCAtMS4zMjgxMiwtMC4xMDkzOCBoIC03LjA0Mjk3IGwgLTEuMDcwMzEsNS41ODU5NCBoIDcuODAwNzggYyAwLjM3NSwwIDAuNzMwNDcsLTAuMDM1MiAxLjA1NDY4LC0wLjEwOTM4IDAuMzI4MTMsLTAuMDc0MiAxLjAyNzM1LC0wLjI3NzM0IDIuMTAxNTcsLTAuNjE3MTggbCAtMS41MTU2Myw0LjIwMzEyIGggLTE4Ljk4MDQ3IGMgMC4yNzM0NCwtMC4zNTkzNyAwLjQ3MjY2LC0wLjY1MjM0IDAuNTk3NjYsLTAuODgyODEgMC40NDUzMSwtMC43NTc4MSAwLjczODI4LC0xLjUwMzkxIDAuODg2NzIsLTIuMjQyMTkiCiAgICAgaWQ9InBhdGgyMiIgLz4KICA8cGF0aAogICAgIGZpbGwtcnVsZT0ibm9uemVybyIKICAgICBmaWxsPSIjMWYyNzc0IgogICAgIGZpbGwtb3BhY2l0eT0iMSIKICAgICBkPSJNIDI0MS4xNTIzNCwxNTUuOTQxNCBIIDIyOS44Nzg5IGwgMC4xODc1LC0wLjU2NjQgYyAwLjA0MywtMC4yNTM5MSAwLjA2MjUsLTAuNDMzNiAwLjA2MjUsLTAuNTM5MDcgMCwtMC4zNTU0NyAtMC4wNzAzLC0wLjY5OTIyIC0wLjIwMzEyLC0xLjAyMzQzIC0wLjEzNjcyLC0wLjMyNDIyIC0wLjMyMDMxLC0wLjY5OTIyIC0wLjU1MDc4LC0xLjEyMTEgbCAtMS45MTc5NywtMy40OTYwOSAtNS4yNDIxOSw0LjU3ODEyIGMgLTAuNDY0ODQsMC40MTc5NyAtMC43OTI5NywwLjc0MjE5IC0wLjk4NDM3LDAuOTcyNjYgLTAuMjkyOTcsMC4zNTU0NyAtMC41MjM0NCwwLjc1MzkxIC0wLjY5MTQxLDEuMTk1MzEgaCAtNS45ODA0NyBjIDEuMDc0MjIsLTAuNzM4MjggMi4xMTcxOSwtMS41NTA3OCAzLjEyODkxLC0yLjQzMzU5IGwgOC4yNDIxOCwtNy4yNjE3MiAtNC42NDA2MiwtOC4yMjI2NiBjIC0wLjQ4ODI4LC0wLjg3ODkgLTAuOTA2MjUsLTEuNTYyNSAtMS4yNjU2MywtMi4wNDY4NyAtMC4yNzM0MywtMC4zNzUgLTAuNjA5MzcsLTAuNzMwNDcgLTEuMDExNzEsLTEuMDcwMzEgaCAxMS41MzEyNSBjIC0wLjA0MywwLjE5MTQgLTAuMDY2NCwwLjQ0OTIxIC0wLjA2NjQsMC43ODUxNSAwLDAuNDQxNDEgMC4wNzAzLDAuODU5MzggMC4yMDcwMywxLjI1NzgxIDAuMTM2NzIsMC4zOTg0NCAwLjMzMjAzLDAuODI4MTMgMC41ODIwMywxLjI4OTA3IGwgMS40ODQzOCwyLjY5OTIyIDQuMTQ0NTMsLTMuNDk2MSBjIDAuNDYwOTQsLTAuMzk4NDQgMC44NTU0NywtMC43OTY4NyAxLjE4MzU5LC0xLjIwNzAzIDAuMzI0MjIsLTAuNDAyMzQgMC41ODIwMywtMC44NDc2NiAwLjc2OTUzLC0xLjMyODEyIGggNi4zNDc2NiBjIC0xLjAzMTI1LDAuNTM5MDYgLTIuMTA1NDcsMS4zMDA3OCAtMy4yMjI2NiwyLjI3MzQzIGwgLTcuNzA3MDMsNi42NjQwNyA0LjczODI4LDkgYyAwLjI1MzkxLDAuNTA3ODEgMC42NzE4OCwxLjE2MDE1IDEuMjYxNzIsMS45NjA5MyAwLjE5MTQxLDAuMjczNDQgMC40ODQzOCwwLjY1MjM1IDAuODg2NzIsMS4xMzY3MiIKICAgICBpZD0icGF0aDI0IiAvPgogIDxwYXRoCiAgICAgZmlsbC1ydWxlPSJub256ZXJvIgogICAgIGZpbGw9IiMxZjI3NzQiCiAgICAgZmlsbC1vcGFjaXR5PSIxIgogICAgIGQ9Im0gMjQ0LjI3NzM0LDE1MC4zMjAzMSBoIDcuOTI1NzggbCAtMS4wNzQyMiw1LjYyMTA5IGggLTcuOTI1NzggeiBtIDAsMCIKICAgICBpZD0icGF0aDI2IiAvPgo8L3N2Zz4K" />'+
          '</g>'+
        '</svg>'+ 
      '</div>';

    curtain.className="hex-opening-curtain";
    curtain.setAttribute("aria-hidden","true");
    curtain.innerHTML=
      '<span class="hex-opening-curtain-track">'+
        '<i></i><i></i><i></i><i></i>'+
      '</span>';
    opening.appendChild(curtain);

    return opening;
  }

  function setupOpeningSkip(opening){
    var button=opening.querySelector(".hex-opening-skip");

    if(!button){
      return;
    }

    button.addEventListener("click",function(){
      if(opening.classList.contains("is-skipping")){
        return;
      }

      if(typeof opening._hexSkipToHero==='function'){
        opening._hexSkipToHero();
        return;
      }
      opening.classList.add("is-skipping");

      if(typeof opening._hexV2Cancel==="function"){
        opening._hexV2Cancel();
      }

      showDirectHero(true);

      document.documentElement.classList.remove(
        "hex-opening-lock"
      );

      window.setTimeout(function(){
        finishOpening(opening);
      },SKIP_FADE_DURATION+50);
    });
  }

  function syncHeroRevealOrigin(opening){
    var frontHand=opening.querySelector(".hex-logo-front-hand");
    var handRect;
    var openingRect;

    if(!frontHand){
      return;
    }

    handRect=frontHand.getBoundingClientRect();
    openingRect=opening.getBoundingClientRect();

    opening.style.setProperty(
      "--hex-hero-origin-x",
      (
        handRect.left+
        handRect.width/2-
        openingRect.left
      )+"px"
    );

    opening.style.setProperty(
      "--hex-hero-origin-y",
      (
        handRect.top+
        handRect.height/2-
        openingRect.top
      )+"px"
    );
  }

  function ensureHeroReady(){
    if(
      window.hexHero&&
      typeof window.hexHero.show==="function"
    ){
      window.hexHero.show();
    }
  }

  function showReturnedHeroTitle(){
    var root=document.documentElement;
    var hero=document.querySelector('.hex-hero-wrap');
    var copy=hero&&hero.querySelector('.hex-hero-catch');
    var run=++heroCatchRun;
    if(!copy)return;
    hero.classList.remove('is-clip-revealed');

    function waitForTitle(){
      if(run!==heroCatchRun||heroIntroDeparted||!hero.isConnected||
        !hero.classList.contains('is-returned-complete'))return;
      if(!isReducedMotion()&&!root.classList.contains('hex-motion-load-error')&&
        !(window.hexPrepareHeroCatch&&window.hexPrepareHeroCatch())){
        window.requestAnimationFrame(waitForTitle);
        return;
      }
      copy.classList.add('is-catch-visible','is-return-title-visible');
      returnedHeroTitleTimer=window.setTimeout(function(){
        returnedHeroTitleTimer=null;
        copy.classList.remove('is-return-title-visible');
        hero.classList.add('is-clip-revealed');
        hero.dispatchEvent(new Event('hex:hero-clips-revealed'));
      },getOpeningSceneDuration(7));
    }
    waitForTitle();
  }

  function showHeroCatch(delay,afterOpening){
    var root=document.documentElement;
    var hero=document.querySelector('.hex-hero-wrap');
    var heroCatch=hero&&hero.querySelector('.hex-hero-catch');
    var run=++heroCatchRun;
    if(!heroCatch){return;}
    hero.classList.add('is-catch-waiting');
    heroCatch.classList.remove('is-catch-visible','is-exploring');
    function playIntro(){
      if(run!==heroCatchRun||heroIntroDeparted||!hero.isConnected)return;
      startHeroIntro();
      hero.classList.remove('is-catch-waiting');
      if(!hero.classList.contains('is-intro-complete')){
        heroCatch.classList.add('is-catch-visible');
      }
    }
    function waitForCatch(){
      if(run!==heroCatchRun||heroIntroDeparted)return;
      var api=window.hexHero;
      var catchReady=isReducedMotion()||root.classList.contains('hex-motion-load-error')||
        (window.hexPrepareHeroCatch&&window.hexPrepareHeroCatch());
      if(!catchReady||(api&&api.prepareCatchPosition&&!api.prepareCatchPosition())){
        window.requestAnimationFrame(waitForCatch);
        return;
      }
      playIntro();
    }
    function waitForHero(){
      if(run!==heroCatchRun||heroIntroDeparted||!hero.isConnected)return;
      if((afterOpening&&root.classList.contains('hex-direct-hero-fade'))||
        root.classList.contains('hex-opening-finishing')||
        document.querySelector('.hex-opening:not(.is-v2-hero-stage):not(.is-skipping)')){
        window.requestAnimationFrame(waitForHero);
        return;
      }
      // The static hero is already visible. The catch can finish preparing after dismissal.
      if(afterOpening&&showHeroGuide(waitForCatch))return;
      waitForCatch();
    }
    window.setTimeout(waitForHero,delay||0);
  }

  function showDirectHero(afterOpening,restoreCompleted){
    var root=document.documentElement;
    var hero=document.querySelector('.hex-hero-wrap');
    var prepared=false;
    var previousGeometry=null;
    var stableFrames=0;
    var alignedOnce=false;
    var backgroundImage=null;
    var backgroundUrl='';
    var cover=null;
    var loadingStarted=performance.now();
    var reduced=isReducedMotion();

    root.classList.add('hex-hero-display-wait');
    if(afterOpening){
      root.classList.add('hex-direct-hero-fade');
    }else if(!hexHistoryNavigation){
      cover=document.createElement('div');
      cover.className='hex-page-yellow-cover hex-direct-hero-cover';
      cover.appendChild(hexCreateLoadingLabel());
      hexAddLoadingHeaderLogo(cover);
      document.body.appendChild(cover);
    }
    ensureHeroReady();

    function revealDirectHero(){
      if(reduced){finish();return;}
      var rect=cover.getBoundingClientRect();
      var radius=Math.hypot(rect.width/2,rect.height/2)+4;
      var started=null;
      cover.querySelector('.hex-simple-loader-label').remove();
      cover.style.maskImage='radial-gradient(circle, transparent 1px, #000 2px)';
      requestAnimationFrame(function reveal(now){
        if(root.classList.contains('hex-history-navigation')){finish();return;}
        if(started===null)started=now;
        var progress=Math.min(1,(now-started)/1100);
        var eased=progress<.5?4*progress*progress*progress:1-Math.pow(-2*progress+2,3)/2;
        var size=1+(radius-1)*eased;
        cover.style.maskImage='radial-gradient(circle, transparent '+size+'px, #000 '+(size+1)+'px)';
        if(progress<1)requestAnimationFrame(reveal);
        else finish();
      });
      function finish(){
        cover.remove();
        if(restoreCompleted)showReturnedHeroTitle();
        else showHeroCatch(0,false);
      }
    }

    function waitForDisplay(){
      var motion=window.hexMotion;
      var api=window.hexHero;
      var headerHeight=parseFloat(getComputedStyle(root)
        .getPropertyValue('--header_height'))||80;
      var target;
      var rect;
      var geometry;

      /* 後続セクションの画像・iframeは待たず、ヒーロー自身の画像を待つ。 */
      var ellipse=hero.querySelector('.hex-hero-ellipse');
      var background=ellipse&&/url\((['"]?)(.*?)\1\)/.exec(
        getComputedStyle(ellipse).backgroundImage);
      var nextBackgroundUrl=background&&background[2]||'';
      if(nextBackgroundUrl!==backgroundUrl){
        backgroundUrl=nextBackgroundUrl;
        backgroundImage=backgroundUrl?new Image():null;
        if(backgroundImage){backgroundImage.src=backgroundUrl;}
      }
      var imagesReady=Array.prototype.every.call(hero.querySelectorAll('img'),function(image){
        return image.complete;
      });
      if(!imagesReady||(backgroundImage&&!backgroundImage.complete)||
        (document.fonts&&document.fonts.status==='loading')){
        window.requestAnimationFrame(waitForDisplay);
        return;
      }
      if(!prepared){
        if(!api||typeof api.prepareDisplay!=='function'||!api.prepareDisplay()){
          window.requestAnimationFrame(waitForDisplay);
          return;
        }
        prepared=true;
      }

      target=Math.max(0,hero.getBoundingClientRect().top+
        window.pageYOffset-(window.innerWidth<=768?headerHeight:0));
      if(!hexHistoryNavigation&&(!alignedOnce||Math.abs(window.pageYOffset-target)>.5)){
        if(motion&&typeof motion.scrollTo==='function'){
          motion.scrollTo(target,{immediate:true,force:true});
        }else{
          window.scrollTo({top:target,left:0,behavior:'instant'});
        }
        alignedOnce=true;
      }
      rect=hero.getBoundingClientRect();
      geometry=[rect.top,rect.left,rect.width,rect.height,window.pageYOffset]
        .map(function(value){return Math.round(value*10)/10;}).join(',');
      stableFrames=geometry===previousGeometry?stableFrames+1:0;
      previousGeometry=geometry;
      if(stableFrames<3||(cover&&!reduced&&performance.now()-loadingStarted<650)){
        window.requestAnimationFrame(waitForDisplay);
        return;
      }
      /* 最後に届いたパーツも合成し、安定した座標で描画してから表示。 */
      if(typeof api.refreshLayers==='function'){api.refreshLayers();}
      if(restoreCompleted&&!hero.classList.contains('is-returned-complete')){
        api.restoreCompleted();
      }
      if(!api.prepareDisplay()){
        prepared=false;
        stableFrames=0;
        window.requestAnimationFrame(waitForDisplay);
        return;
      }
      root.classList.add('hex-hero-first-frame-ready');
      showPendingPage();
      if(afterOpening)root.classList.add('hex-direct-hero-fade-ready');
      root.classList.remove('hex-hero-display-wait','hex-hero-return-preparing');
      document.dispatchEvent(new Event('hex:hero-display-ready'));
      /* ページ全体のloadを待たず、初期ズームの終盤で見出しを再生する。 */
      if(cover)revealDirectHero();
      else if(!hexHistoryNavigation)showHeroCatch(180,true);
      /* 操作開始と後続コンテンツの準備は従来のタイミングを維持する。 */
      var wasInert=hero.inert;
      hero.inert=true;
      function waitForIntro(){
        if(document.readyState!=='complete'||
          root.classList.contains('hex-motion-preparing')||
          document.getElementById('hex-motion-preparation-cover')){
          window.requestAnimationFrame(waitForIntro);
          return;
        }
        hero.inert=wasInert;
      }
      window.requestAnimationFrame(waitForIntro);
      if(afterOpening)window.setTimeout(function(){
        root.classList.remove('hex-direct-hero-fade','hex-direct-hero-fade-ready');
      },DIRECT_HERO_FADE_DURATION+100);
    }

    window.requestAnimationFrame(waitForDisplay);
  }

  function finishOpening(opening,onHandoffComplete){
    var root=document.documentElement;
    var host=opening&&opening._hexOpeningHost;
    var hero=document.querySelector(".hex-hero-wrap");
    var heroPreview=opening&&opening._hexOpeningHeroPreview;
    var headerHeight=parseFloat(
      getComputedStyle(root)
        .getPropertyValue("--header_height")
    )||80;
    var previousScrollBehavior=root.style.scrollBehavior;
    var previousOverflowAnchor=root.style.overflowAnchor;
    var finished=false;

    function setPageScroll(targetTop){
      var motion=window.hexMotion;

      if(
        motion&&
        typeof motion.scrollTo==="function"
      ){
        motion.scrollTo(targetTop,{
          immediate:true,
          force:true
        });
        return;
      }

      window.scrollTo({
        top:targetTop,
        left:0,
        behavior:"auto"
      });
    }

    /*
     * 長い開幕スクロール領域を削除すると、削除前のscrollYが
     * 通常ページへ一瞬引き継がれる。ヒーロー複製を残して画面を覆い、
     * レイアウト確定後に複数回ヒーロー先頭へ揃える。
     */
    root.classList.add("hex-opening-finishing");
    root.style.scrollBehavior="auto";
    root.style.overflowAnchor="none";

    if(opening&&heroPreview){
      opening._hexKeepHeroPreview=true;
    }

    root.classList.remove("hex-opening-lock");

    if(
      opening&&
      typeof opening._hexOpeningCleanup==="function"
    ){
      opening._hexOpeningCleanup();
      opening._hexOpeningCleanup=null;
    }

    if(host&&host.parentNode){
      host.parentNode.removeChild(host);
    }else if(opening&&opening.parentNode){
      opening.parentNode.removeChild(opening);
    }

    function alignHero(){
      var targetTop;

      if(!hero){
        setPageScroll(0);
        return;
      }

      targetTop=Math.max(
        0,
        hero.getBoundingClientRect().top+
          window.pageYOffset-(window.innerWidth<=768?headerHeight:0)
      );
      setPageScroll(targetTop);
    }

    function completeHandoff(){
      if(finished){
        return;
      }
      // Keep the initial-state cover until the live canvas has rendered its frame.
      var api=window.hexHero;
      if(heroPreview&&api&&api.prepareDisplay&&!api.prepareDisplay()){
        requestAnimationFrame(completeHandoff);
        return;
      }
      finished=true;

      root.style.scrollBehavior=previousScrollBehavior;
      root.style.overflowAnchor=previousOverflowAnchor;
      root.classList.remove("hex-opening-finishing");

      if(heroPreview&&heroPreview.parentNode){
        heroPreview.parentNode.removeChild(heroPreview);
      }
      if(opening){
        opening._hexOpeningHeroPreview=null;
        opening._hexKeepHeroPreview=false;
      }

      window.dispatchEvent(new Event("scroll"));
      if(onHandoffComplete)onHandoffComplete();
    }

    alignHero();

    requestAnimationFrame(function(){
      alignHero();
      requestAnimationFrame(function(){
        alignHero();
        document.dispatchEvent(
          new Event("hex:opening-finished")
        );
        requestAnimationFrame(completeHandoff);
      });
    });
  }

  function showPendingPage(){
    document.documentElement.classList.remove(
      "hex-opening-pending"
    );
  }

  function clamp(value,min,max){
    return Math.min(max,Math.max(min,value));
  }

  function phase(value,start,end){
    return clamp((value-start)/(end-start),0,1);
  }

  function createOpeningProgressNav(opening,sceneCount,heroDotIndex){
    var nav=document.createElement("nav");

    nav.className="hex-opening-progress-nav";
    nav.setAttribute("aria-label","開幕シーン");

    for(var index=0;index<sceneCount;index+=1){
      var button=document.createElement("button");
      button.type="button";
      button.className="hex-progress-dot";
      button.setAttribute(
        "aria-label",
        index===heroDotIndex
          ? "ヒーローへ移動"
          : "開幕シーン"+(index+1)+"へ移動"
      );
      button.setAttribute("data-scene-index",String(index));
      nav.appendChild(button);
    }

    if(sharedNav){sharedNav.remove();}
    sharedNav=nav;
    document.body.appendChild(nav);
    return nav;
  }

  function createOpeningScrollCue(opening){
    var cue=document.createElement("div");
    cue.className="hex-opening-scroll-cue";
    cue.setAttribute("aria-hidden","true");
    cue.innerHTML="<span>SCROLL</span><i></i>";
    opening.appendChild(cue);
    return cue;
  }

  /*
   * 2026 rebuild: fixed-position scene replacement with a four-band curtain.
   * Images do not travel; only the curtain and the incoming copy/logo move.
   */
  function startOpeningCurtainSequence(
    opening,
    introStage,
    slideStage,
    messageStage,
    replayRequested,
    startIndex,
    onHeroCovered
  ){
    var scenes=collectOpeningScenes(opening,introStage,slideStage,messageStage);
    var blueExit=opening.querySelector('.hex-opening-final-logo.is-background-only');
    var visualScenes=blueExit?scenes.concat(blueExit):scenes;
    var index=0;
    var cancelled=false;
    var timers=[];
    var curtain=opening.querySelector(".hex-opening-curtain");
    var track=curtain&&curtain.querySelector(".hex-opening-curtain-track");
    var bands=track
      ?Array.prototype.slice.call(track.children)
      :[];
    var reduced=isReducedMotion();
    var nav=null;
    var cue=null;
    var transitionLocked=false;
    var wheelAmount=0;
    var wheelTimer=null;
    var touchStartX=null;
    var touchStartY=null;
    /* 開幕各場面の表示時間。0にすると自動進行を停止。 */
    var autoAdvanceTimer=null;
    var copyStartedAt=0;
    var WHEEL_THRESHOLD=45;
    var SWIPE_THRESHOLD=42;
    var screenShort=Math.min(window.screen.width,window.screen.height);
    var screenLong=Math.max(window.screen.width,window.screen.height);
    var compactIphone=
      /iPhone/i.test(window.navigator.userAgent)&&
      screenShort<=375&&screenLong<=667;
    var curtainApiReady=!!(
      track&&
      bands.length===4&&
      typeof track.animate==="function"&&
      window.CSS&&
      typeof window.CSS.supports==="function"&&
      window.CSS.supports("clip-path","inset(0 0 0 0)")
    );
    var useFadeTransitions=compactIphone||!curtainApiReady;



    function later(callback,delay){
      var timer=window.setTimeout(function(){
        timers=timers.filter(function(item){return item!==timer;});
        if(!cancelled){callback();}
      },delay);
      timers.push(timer);
      return timer;
    }

    function wait(delay){
      return new Promise(function(resolve){later(resolve,delay);});
    }

    function cancel(){
      opening.classList.remove("is-returning-from-hero");
      cancelled=true;
      window.clearTimeout(autoAdvanceTimer);
      timers.forEach(window.clearTimeout);
      timers=[];
      window.clearTimeout(wheelTimer);
      bands.forEach(function(band){
        if(band.getAnimations){
          band.getAnimations().forEach(function(animation){animation.cancel();});
        }
      });
      if(track&&track.getAnimations){
        track.getAnimations().forEach(function(animation){animation.cancel();});
      }
      var loader=document.querySelector(".hex-simple-loader");
      if(loader){loader.remove();}

      window.removeEventListener("wheel",onWheel,true);
      window.removeEventListener("touchstart",onTouchStart,true);
      window.removeEventListener("touchmove",onTouchMove,true);
      window.removeEventListener("touchend",onTouchEnd,true);
      window.removeEventListener("touchcancel",onTouchCancel,true);
      document.removeEventListener("keydown",onKeyDown);
      document.removeEventListener('visibilitychange',onVisibilityChange);
    }

    opening._hexSkipToHero=function(){
      cancel();
      startOpeningCurtainSequence(opening,introStage,slideStage,messageStage,true,scenes.length);
    };
    opening._hexV2Cancel=cancel;
    opening._hexOpeningCleanup=cancel;
    opening.classList.add("is-curtain-sequence");

    /* SKIP時は押した場面を残し、その上で中央の丸を広げる。 */
    if(startIndex===undefined||startIndex<scenes.length){
      visualScenes.forEach(function(scene,sceneIndex){
        scene.classList.toggle("is-v2-current",!onHeroCovered&&sceneIndex===0);
        scene.setAttribute("aria-hidden",!onHeroCovered&&sceneIndex===0?"false":"true");
      });
    }

    function animateIncoming(scene){
      var introMain;
      if(!scene){return;}
      var staticHero=scene.querySelector('.hex-opening-intro-hero-scene');
      if(staticHero&&staticHero._hexSyncStaticHero)staticHero._hexSyncStaticHero();
      var hasImage=scene===introStage||scene.parentElement===slideStage;
      var imageAlreadyRevealed=scene.classList.contains("is-v2-loader-image-ready");
      scene.classList.remove("is-v2-entered");
      if(hasImage&&!imageAlreadyRevealed){
        scene.classList.remove("is-v2-image-entered");
      }
      void scene.offsetWidth;
      scene.classList.add("is-v2-entered");
      if(scene===introStage&&scene.dataset.copyDuration)copyStartedAt=performance.now();
      if(hasImage){
        scene.classList.add("is-v2-image-entered");
      }
      scene.classList.remove("is-v2-loader-image-ready");

      if(scene===introStage||scene===messageStage||scene.parentElement===slideStage){
        introMain=scene.querySelector(".hex-opening-intro-main,.hex-opening-slide-title");
        if(introMain){
          prepareOpeningIntroCharRoll(introMain);
          if(introMain._hexOpeningSharedRoll){
            if(!reduced)introMain._hexOpeningSharedRoll.play();
          }else{introMain.classList.add("is-char-roll-played");}
        }
      }

    }

    function activate(nextIndex){
      visualScenes.forEach(function(scene,sceneIndex){
        var active=sceneIndex===nextIndex;
        scene.classList.toggle("is-v2-current",active);
        scene.setAttribute("aria-hidden",active?"false":"true");
      });
      animateIncoming(visualScenes[nextIndex]);
    }

    function updateDots(heroSelected){
      var activeDotIndex;
      if(!nav){return;}
      var logo=opening.querySelector('.hex-opening-final-logo .hex-logo-story');
      if(PLAY_FINAL_LOGO&&logo)logo.classList.toggle('is-playing',scenes[index]===logo.parentElement);
      activeDotIndex=heroSelected?scenes.length:index;
      Array.prototype.forEach.call(
        nav.querySelectorAll(".hex-progress-dot"),
        function(dot,dotIndex){
          var current=dotIndex===activeDotIndex;
          dot.classList.toggle("is-current",current);
          dot.classList.toggle(
            "is-passed",
            dotIndex<activeDotIndex
          );
          if(current){dot.setAttribute("aria-current","step");}
          else{dot.removeAttribute("aria-current");}
        }
      );
    }

    function scheduleAutoAdvance(){
      window.clearTimeout(autoAdvanceTimer);
      if(cancelled||transitionLocked||document.hidden||!opening.isConnected)return;
      var duration=Number(scenes[index].dataset.copyDuration)||getOpeningSceneDuration(index+1);
      if(!duration)return;
      /* 各場面のドットごとに計時する。 */
      if(scenes[index]===introStage&&introStage.dataset.copyDuration){
        duration=Math.max(0,duration-(performance.now()-copyStartedAt));
      }
      var activeDot=nav&&nav.querySelector('.hex-progress-dot.is-current');
      if(activeDot){
        activeDot.classList.remove('is-timing');
        void activeDot.offsetWidth;
        activeDot.style.setProperty('--hex-opening-auto-duration',duration+'ms');
        activeDot.classList.add('is-timing');
      }
      autoAdvanceTimer=window.setTimeout(function(){step(1);},duration);
    }

    function stopAutoAdvance(){
      window.clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer=null;
      if(nav){
        Array.prototype.forEach.call(nav.querySelectorAll('.hex-progress-dot'),function(dot){
          dot.classList.remove('is-timing');
        });
      }
    }

    function onVisibilityChange(){
      if(document.hidden){stopAutoAdvance();}
      else if(!transitionLocked){scheduleAutoAdvance();}
    }

    function runFadeTransition(currentScene,nextScene){
      var duration=930;
      var incomingContainer=null;
      var started=null;

      if(!nextScene){return Promise.resolve();}

      nextScene.classList.add("is-v2-incoming");
      nextScene.setAttribute("aria-hidden","false");
      nextScene.style.setProperty("z-index","4","important");
      nextScene.style.setProperty("opacity","0","important");
      incomingContainer=nextScene.parentElement;
      if(
        incomingContainer&&
        incomingContainer.classList.contains("hex-opening-slides")
      ){
        incomingContainer.style.setProperty("z-index","3","important");
      }
      animateIncoming(nextScene);

      return new Promise(function(resolve){
        function frame(now){
          var progress;
          var eased;

          if(cancelled){resolve();return;}
          if(started===null){started=now;}
          progress=Math.min(1,(now-started)/duration);
          eased=1-Math.pow(1-progress,3);
          nextScene.style.setProperty(
            "opacity",
            String(eased),
            "important"
          );

          if(progress<1){
            window.requestAnimationFrame(frame);
            return;
          }

          visualScenes.forEach(function(scene){
            var active=scene===nextScene;
            scene.classList.toggle("is-v2-current",active);
            scene.classList.remove("is-v2-incoming");
            scene.setAttribute("aria-hidden",active?"false":"true");
            scene.style.removeProperty("z-index");
            scene.style.removeProperty("opacity");
          });
          if(incomingContainer){
            incomingContainer.style.removeProperty("z-index");
          }
          resolve();
        }

        window.requestAnimationFrame(frame);
      });
    }

    function runCurtain(currentScene,nextScene,isHero,direction){
      var outgoingTextOnly=!!(currentScene&&currentScene===messageStage);

      if(outgoingTextOnly){
        currentScene.classList.add("is-v2-text-exiting");
      }

      if(reduced){
        if(nextScene){activate(visualScenes.indexOf(nextScene));}
        if(currentScene){currentScene.classList.remove("is-v2-text-exiting");}
        return Promise.resolve();
      }

      if(useFadeTransitions){
        return runFadeTransition(currentScene,nextScene).then(function(){
          if(currentScene){
            currentScene.classList.remove("is-v2-text-exiting");
          }
        });
      }

      curtain.classList.add("is-active","is-v2-running");

      var vertical=!opening.classList.contains("is-returning-from-hero")&&window.matchMedia("(max-width:768px)").matches;
      var duration=930;
      // 参考映像の約935ms（800msの帯変形＋段差）に合わせる。
      // 入り約195ms / 横断約363ms / 4本を細く見せる約186ms / 抜け約186ms。
      var entryEnd=.21;
      var sweepEnd=.60;
      var thinExitStart=.80;
      var backwards=direction<0;
      var totalDuration=duration;
      var incomingClipFrame=null;
      var outgoingAnimation=null;
      var trackAnimation=null;
      var bandAnimations=[];
      var incomingContainer=null;

      if(nextScene){
        nextScene.classList.add("is-v2-incoming");
        nextScene.setAttribute("aria-hidden","false");
        nextScene.style.setProperty("z-index","4","important");
        incomingContainer=nextScene.parentElement;
        if(
          incomingContainer&&
          incomingContainer.classList.contains("hex-opening-slides")
        ){
          incomingContainer.style.setProperty("z-index","3","important");
        }
        animateIncoming(nextScene);
        nextScene.style.setProperty(
          "clip-path",
          vertical
            ?(backwards
              ?"inset(0 0 100% 0)"
              :"inset(100% 0 0 0)")
            :(backwards
              ?"inset(0 100% 0 0)"
              :"inset(0 0 0 100%)"),
          "important"
        );
      }else if(isHero&&currentScene){
        outgoingAnimation=currentScene.animate(
          vertical
            ?[
              {clipPath:"inset(0 0 0 0)"},
              {clipPath:"inset(0 0 100% 0)"}
            ]
            :[
              {clipPath:"inset(0 0 0 0)"},
              {clipPath:"inset(0 100% 0 0)"}
            ],
          {
            duration:duration,
            delay:70,
            easing:"cubic-bezier(0,.6,.25,1)",
            fill:"both"
          }
        );
      }

      var animations=hexAnimateCurtain(track,bands,vertical,backwards,duration);
      trackAnimation=animations.track;
      bandAnimations=animations.bands;

      /*
       * 次画像の境界を独立した時間アニメーションで動かすと、
       * 4本目との間が「透明な5本目」のように見える。
       * 実際の末尾帯の座標へ毎フレーム直結して隙間をなくす。
       */
      if(nextScene){
        (function syncIncomingClip(){
          var curtainRect;
          var edgeBandRect;
          var clipValue;
          var edge;
          var limit;

          if(cancelled||!nextScene.isConnected){return;}

          curtainRect=curtain.getBoundingClientRect();
          edgeBandRect=(backwards?bands[0]:bands[bands.length-1])
            .getBoundingClientRect();

          if(vertical){
            limit=curtainRect.height;
            if(backwards){
              edge=Math.max(
                0,
                Math.min(limit,curtainRect.bottom-edgeBandRect.top)
              );
              clipValue="inset(0 0 "+edge+"px 0)";
            }else{
              edge=Math.max(
                0,
                Math.min(limit,edgeBandRect.bottom-curtainRect.top)
              );
              clipValue="inset("+edge+"px 0 0 0)";
            }
          }else{
            limit=curtainRect.width;
            if(backwards){
              edge=Math.max(
                0,
                Math.min(limit,curtainRect.right-edgeBandRect.left)
              );
              clipValue="inset(0 "+edge+"px 0 0)";
            }else{
              edge=Math.max(
                0,
                Math.min(limit,edgeBandRect.right-curtainRect.left)
              );
              clipValue="inset(0 0 0 "+edge+"px)";
            }
          }

          nextScene.style.setProperty("clip-path",clipValue,"important");
          incomingClipFrame=window.requestAnimationFrame(syncIncomingClip);
        })();
      }

      return wait(totalDuration+40).then(function(){
        if(incomingClipFrame){
          window.cancelAnimationFrame(incomingClipFrame);
          incomingClipFrame=null;
        }
        if(outgoingAnimation){outgoingAnimation.cancel();}
        if(trackAnimation){trackAnimation.cancel();}
        bandAnimations.forEach(function(animation){animation.cancel();});
        curtain.classList.remove("is-active","is-v2-running");

        if(nextScene){
          visualScenes.forEach(function(scene){
            var active=scene===nextScene;
            scene.classList.toggle("is-v2-current",active);
            scene.classList.remove("is-v2-incoming");
            scene.classList.remove("is-v2-text-exiting");
            scene.setAttribute("aria-hidden",active?"false":"true");
            scene.style.removeProperty("z-index");
            scene.style.removeProperty("clip-path");
            scene.style.removeProperty("-webkit-clip-path");
          });
          if(incomingContainer){
            incomingContainer.style.removeProperty("z-index");
          }
        }
      });
    }

    function runHeroCircleReveal(fromCenter){
      var preview=createOpeningHeroPreview();
      var wordmark=opening.querySelector(".hex-logo-company-name");
      var previewRect;
      var wordmarkRect;
      var originX;
      var originY;
      var radius;
      var started;

      if(!preview){return Promise.resolve();}

      syncOpeningHeroPreview(preview);
      opening.classList.add("is-v2-hero-stage");
      preview.classList.add("is-v2-circle-reveal");
      previewRect=preview.getBoundingClientRect();
      wordmarkRect=!fromCenter&&wordmark&&wordmark.getBoundingClientRect();
      originX=wordmarkRect&&wordmarkRect.width
        ?wordmarkRect.left+wordmarkRect.width/2-previewRect.left
        :previewRect.width/2;
      originY=wordmarkRect&&wordmarkRect.height
        ?wordmarkRect.top+wordmarkRect.height/2-previewRect.top
        :previewRect.height/2;
      radius=Math.hypot(
        Math.max(originX,previewRect.width-originX),
        Math.max(originY,previewRect.height-originY)
      )+4;

      preview.style.setProperty(
        "clip-path",
        "circle(1px at "+originX+"px "+originY+"px)"
      );
      preview.style.setProperty(
        "-webkit-clip-path",
        "circle(1px at "+originX+"px "+originY+"px)"
      );

      return new Promise(function(resolve){
        function frame(now){
          var progress;
          var eased;
          var currentRadius;

          if(cancelled){resolve();return;}
          syncOpeningHeroPreview(preview);
          if(!started){started=now;}
          progress=Math.min(1,(now-started)/1100);
          eased=progress<.5
            ?4*progress*progress*progress
            :1-Math.pow(-2*progress+2,3)/2;
          currentRadius=1+(radius-1)*eased;
          preview.style.setProperty(
            "clip-path",
            "circle("+currentRadius+"px at "+originX+"px "+originY+"px)"
          );
          preview.style.setProperty(
            "-webkit-clip-path",
            "circle("+currentRadius+"px at "+originX+"px "+originY+"px)"
          );

          if(progress<1){
            window.requestAnimationFrame(frame);
          }else{
            resolve();
          }
        }

        window.requestAnimationFrame(frame);
      });
    }

    function finishToHero(fromCenter){
      if(transitionLocked){return;}
      stopAutoAdvance();
      transitionLocked=true;
      ensureHeroReady();
      if(window.hexHero&&window.hexHero.prepareOpeningHandoff){
        window.hexHero.prepareOpeningHandoff();
      }
      opening.classList.add("is-v2-hero-stage");
      var hero=document.querySelector('.hex-hero-wrap');
      if(hero)hero.classList.add('is-catch-waiting');

      // 最後の日本語キャッチから、中央の丸演出でヒーローへ。
      updateDots(true);
      runHeroCircleReveal(true).then(function(){
        if(cancelled)return;
        visualScenes.forEach(function(scene){
          scene.classList.remove("is-v2-current");
          scene.setAttribute("aria-hidden","true");
        });
        if(cancelled){return;}
        // 丸演出と複製からの切り替えが済んでから、見出しの再生と計時を始める。
        finishOpening(opening,function(){showHeroCatch(0,true);});
      });
    }

    function goTo(nextIndex){
      var nextScene;

      if(cancelled||transitionLocked||!opening.isConnected){return;}
      if(nextIndex>=scenes.length){
        if(blueExit&&index===scenes.length-1){
          stopAutoAdvance();
          transitionLocked=true;
          runCurtain(scenes[index],blueExit,false,1).then(function(){
            if(cancelled)return;
            transitionLocked=false;
            finishToHero();
          });
        }else{
          finishToHero();
        }
        return;
      }
      nextIndex=Math.max(0,nextIndex);
      if(nextIndex===index){return;}

      stopAutoAdvance();
      transitionLocked=true;
      nextScene=scenes[nextIndex];

      runCurtain(
        scenes[index],
        nextScene,
        false,
        nextIndex<index?-1:1
      ).then(function(){
        index=nextIndex;
        updateDots(false);
        transitionLocked=false;
        if(!cancelled){scheduleAutoAdvance();}
      });
    }

    function step(direction){
      if(direction>0){goTo(index+1);}
      else if(direction<0){goTo(index-1);}
    }

    function createOpeningHeroPreview(){
      if(opening._hexOpeningHeroPreview)return opening._hexOpeningHeroPreview;
      var scene=window.hexHero&&window.hexHero.createOpeningIntroScene&&
        window.hexHero.createOpeningIntroScene();
      if(!scene)return null;
      var preview=document.createElement('div');
      preview.className='hex-opening-hero-preview hex-v2-opening-preview is-active';
      preview.setAttribute('aria-hidden','true');
      // Reveal the initial plinth, house and family, then hand over to the live hero.
      preview.appendChild(scene);
      document.body.appendChild(preview);
      scene._hexSyncStaticHero();
      opening._hexOpeningHeroPreview=preview;
      return preview;
    }

    function syncOpeningHeroPreview(preview){
      var hero=document.querySelector('.hex-hero');
      if(!hero)return;
      // Keep cloud drift continuous without regenerating a full composite image.
      hero.querySelectorAll('.hex-cloud').forEach(function(cloud){
        var kind=Array.from(cloud.classList).find(function(name){
          return /^hex-cloud--[1-6]$/.test(name);
        });
        var target=kind&&preview.querySelector('.'+kind);
        if(target){
          target.style.animation='none';
          target.style.transform=getComputedStyle(cloud).transform;
        }
      });
    }

    function onWheel(event){
      if(cancelled||hexIsDesktopHeroHeaderTarget(event.target)){return;}
      event.preventDefault();
      if(transitionLocked){return;}

      wheelAmount+=event.deltaY;
      window.clearTimeout(wheelTimer);
      wheelTimer=window.setTimeout(function(){wheelAmount=0;},120);

      if(Math.abs(wheelAmount)>=WHEEL_THRESHOLD){
        step(wheelAmount>0?1:-1);
        wheelAmount=0;
      }
    }

    function onTouchStart(event){
      if(hexIsDesktopHeroHeaderTarget(event.target)){onTouchCancel();return;}
      if(event.touches&&event.touches.length===1){
        touchStartX=event.touches[0].clientX;
        touchStartY=event.touches[0].clientY;
      }else{
        touchStartX=null;
        touchStartY=null;
      }
    }

    function onTouchMove(event){
      if(cancelled||hexIsDesktopHeroHeaderTarget(event.target)){return;}
      event.preventDefault();
    }

    function onTouchEnd(event){
      var dx;
      var dy;
      if(touchStartX===null||touchStartY===null||
        !event.changedTouches||!event.changedTouches.length){
        onTouchCancel();
        return;
      }
      dx=event.changedTouches[0].clientX-touchStartX;
      dy=event.changedTouches[0].clientY-touchStartY;
      onTouchCancel();
      if(window.matchMedia("(max-width:768px)").matches&&
        Math.abs(dx)>Math.abs(dy)){
        if(Math.abs(dx)>=SWIPE_THRESHOLD){step(dx<0?1:-1);}
      }else if(Math.abs(dy)>=SWIPE_THRESHOLD){
        step(dy<0?1:-1);
      }
    }

    function onTouchCancel(){
      touchStartX=null;
      touchStartY=null;
    }

    function onKeyDown(event){
      if(!opening.isConnected||transitionLocked||hexIsDesktopHeroHeaderTarget(event.target)){return;}
      if(["ArrowDown","PageDown"," ","Enter"].indexOf(event.key)>=0){
        event.preventDefault();
        step(1);
      }else if(["ArrowUp","PageUp"].indexOf(event.key)>=0){
        event.preventDefault();
        step(-1);
      }
    }

    function collectPreloadUrls(){
      var urls=[];
      var hero=document.querySelector(".hex-hero-wrap");
      var ellipse;
      var ellipseImage;
      Array.prototype.forEach.call(
        opening.querySelectorAll("img"),
        function(image){
          var source=image.currentSrc||image.src;
          if(source){urls.push(source);}
        }
      );
      if(hero){
        Array.prototype.forEach.call(hero.querySelectorAll("img"),function(image){
          var source=image.currentSrc||image.src;
          if(source){urls.push(source);}
        });
        ellipse=hero.querySelector(".hex-hero-ellipse");
        ellipseImage=ellipse&&/url\((['"]?)(.*?)\1\)/.exec(
          getComputedStyle(ellipse).backgroundImage);
        if(ellipseImage&&ellipseImage[2]){urls.push(ellipseImage[2]);}
      }
      return urls.filter(function(url,itemIndex,list){
        return list.indexOf(url)===itemIndex;
      });
    }

    function preload(url){
      return new Promise(function(resolve){
        /* 表示用のCORS画像を再利用し、別モードでの二重取得を避ける。 */
        var existing=Array.prototype.find.call(document.images,function(item){
          return (item.currentSrc||item.src)===url;
        });
        var image=existing||new Image();
        var settled=false;

        function complete(){
          if(settled){return;}
          settled=true;
          image.removeEventListener('load',loaded);
          image.removeEventListener('error',complete);
          resolve();
        }

        function loaded(){
          if(typeof image.decode==="function"){
            image.decode().then(complete).catch(complete);
          }else{
            complete();
          }
        }
        image.addEventListener('load',loaded,{once:true});
        image.addEventListener('error',complete,{once:true});
        if(!existing)image.src=url;
        if(image.complete){
          if(image.naturalWidth)loaded();
          else complete();
        }
      });
    }

    function showLoader(){
      var loader=document.createElement("div");
      loader.appendChild(hexCreateLoadingLabel());
      hexAddLoadingHeaderLogo(loader);
      var urls=collectPreloadUrls();
      var started=0;
      var maximumTimer;
      var loaderFinished=false;

      loader.className="hex-simple-loader is-loading-phase";

      document.body.appendChild(loader);

      function finish(resolve){
        if(loaderFinished){return;}
        loaderFinished=true;
        window.clearTimeout(maximumTimer);
        var remaining=Math.max(700-(Date.now()-started),0);
        later(function(){revealOpening(resolve);},remaining);
      }

      function revealOpening(resolve){
        if(cancelled){return;}
        var firstScene=scenes[0];
        if(!firstScene){
          loader.remove();
          resolve();
          return;
        }
        opening.appendChild(loader);
        loader.classList.add("is-curtain-outgoing");
        runCurtain(loader,firstScene,false,1).then(function(){
          loader.remove();
          resolve(true);
        });
      }
      return new Promise(function(resolve){
        function startResourceLoading(){
          var tasks;

          started=Date.now();
          loader.classList.remove("is-logo-phase","is-logo-hiding");
          loader.classList.add("is-loading-phase");
          tasks=urls.map(preload);

          if(typeof window.hexPreloadThree==="function"){
            tasks.push(window.hexPreloadThree().catch(function(){}));
          }

          if(document.fonts&&document.fonts.ready){
            tasks.push(document.fonts.ready.catch(function(){}));
          }

          maximumTimer=window.setTimeout(function(){
            finish(resolve);
          },6000);

          Promise.all(tasks).then(function(){
            finish(resolve);
          });
        }

        startResourceLoading();
      });
    }

    function begin(firstSceneEntered){
      if(cancelled){return;}
      if(!scenes.length){
        finishToHero();
        return;
      }

      /* 画像5場面＋日本語キャッチ＋ヒーローの計7ドット。 */
      nav=sharedNav||createOpeningProgressNav(opening,scenes.length+1,scenes.length);
      Array.prototype.forEach.call(
        nav.querySelectorAll(".hex-progress-dot"),
        function(dot,dotIndex){
          if(dotIndex===scenes.length){
            dot.setAttribute('aria-label','ヒーローへ移動');
          }else if(scenes[dotIndex].classList.contains('hex-opening-final-logo')){
            dot.setAttribute('aria-label',PLAY_FINAL_LOGO?'ロゴアニメーションへ移動':'ヒーロー直前の青背景へ移動');
          }else if(scenes[dotIndex]===messageStage){
            var messageTitle=messageStage.querySelector('.hex-opening-message-main');
            var label=messageTitle?messageTitle.textContent.replace(/\u00a0/g,' ').trim():'すぐそばにある、特別な時間。';
            dot.setAttribute('aria-label',label+'へ移動');
          }
        }
      );
      opening.querySelectorAll(".hex-opening-scroll-cue").forEach(function(item){item.remove();});
      cue=createOpeningScrollCue(opening);

      nav.onclick=function(event){
        var button=event.target.closest(".hex-progress-dot");
        if(!button){return;}
        var target=Number(button.getAttribute("data-scene-index"));
        if(opening.isConnected&&!cancelled){goTo(target);return;}
        if(heroIntroDeparted){return;}
        if(target>=scenes.length){return;}
        heroCatchRun+=1;
        stopHeroIntro();
        heroIntroStarted=false;
        document.documentElement.classList.add('hex-opening-lock');
        opening.classList.remove('is-skipping','is-v2-hero-stage');
        opening.classList.add("is-returning-from-hero");
        document.body.insertBefore(opening._hexOpeningHost,document.body.firstChild);
        startOpeningCurtainSequence(opening,introStage,slideStage,messageStage,true,target,function(){
          var hero=document.querySelector('.hex-hero-wrap');
          hero.classList.remove('is-intro-playing','is-intro-complete','is-clip-revealed');
          var copy=hero.querySelector('.hex-hero-catch');
          if(copy){copy.classList.remove('is-catch-visible','is-exploring');}
          document.dispatchEvent(new Event('hex:hero-intro-reset'));
          if(window.hexHero&&window.hexHero.reset){
            window.hexHero.reset({forOpening:true});
          }
        });
      };

      window.addEventListener("wheel",onWheel,{passive:false,capture:true});
      window.addEventListener("touchstart",onTouchStart,{passive:true,capture:true});
      window.addEventListener("touchmove",onTouchMove,{passive:false,capture:true});
      window.addEventListener("touchend",onTouchEnd,{passive:true,capture:true});
      window.addEventListener("touchcancel",onTouchCancel,{passive:true,capture:true});
      document.addEventListener("keydown",onKeyDown);
      document.addEventListener('visibilitychange',onVisibilityChange);

      if(startIndex>=scenes.length){
        finishToHero(true);
        return;
      }
      index=Math.max(0,Math.min(scenes.length-1,startIndex||0));
      if(onHeroCovered){
        transitionLocked=true;
        runCurtain(null,scenes[index],false,-1).then(function(){
          if(cancelled)return;
          onHeroCovered();
          opening.classList.remove("is-returning-from-hero");
          transitionLocked=false;
          updateDots(false);
          scheduleAutoAdvance();
        });
        return;
      }
      if(!firstSceneEntered)activate(index);
      updateDots(false);
      scheduleAutoAdvance();
    }

    if(!isReducedMotion()&&startIndex===undefined){
      showLoader().then(begin);
    }else{
      begin();
    }
  }

  function initOpening(){
    var opening;
    var openingHost;
    var introStage=null;
    var slides;
    var slideStage=null;
    var messageStage=null;
    var fromHeaderLogo=consumeHeaderLogoNavigation();

    if(!isTopPage()){
      showPendingPage();
      return;
    }

    createOpeningReplayButton();

    var replayRequested=isReplayRequested();
    clearReplayRequest();
    var restoreCompleted=hexHistoryNavigation||(!FORCE_PLAY&&!replayRequested&&shouldRestoreCompletedHero(fromHeaderLogo));
    var directHero=restoreCompleted||isReducedMotion()||
      (!FORCE_PLAY&&!replayRequested&&hasViewedOpening());


    if(!FORCE_PLAY){
      rememberOpeningViewed();
    }

    ensureHeroReady();

    opening=createOpeningElement();
    document.documentElement.classList.add("hex-opening-lock");
    setupOpeningSkip(opening);
    collectOpeningIntro();
    slides=collectOpeningSlides().slice(0,4);
    collectOpeningMessage();

    if(slides.length){
      slideStage=createOpeningSlides(opening,slides);
    }

    openingHost=document.createElement("div");
    openingHost.className="hex-opening-scroll-host";
    openingHost.appendChild(opening);
    opening._hexOpeningHost=openingHost;
    if(directHero){
      var sceneCount=collectOpeningScenes(opening,introStage,slideStage,messageStage).length;
      createOpeningProgressNav(opening,sceneCount+1,sceneCount);
      /* 共通ドットのクリック制御を作り、開幕の計時・入力は停止する。 */
      startOpeningCurtainSequence(opening,introStage,slideStage,messageStage,true,sceneCount-1);
      opening._hexV2Cancel();
      document.documentElement.classList.remove('hex-opening-lock');
      removeOpeningSourceBlocks();
      showDirectHero(false,restoreCompleted);
      return;
    }
    document.body.insertBefore(openingHost,document.body.firstChild);

    /* 開幕中の背面もHero先頭へ揃える */
    window.scrollTo(0,0);

    /*
     * 開幕レイヤーを先に設置してからページを表示する。
     * 2フレーム待ち、初期状態が描画されてからスクロール制御を開始する。
     */
    showPendingPage();

    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        document.documentElement.classList.add("hex-opening-ready");
        startOpeningCurtainSequence(
          opening,
          introStage,
          slideStage,
          messageStage,
          replayRequested
        );
      });
    });
  }

  initOpening();
});

/* =======================================
   トップ サービス案内
======================================= */
hexReady(function(){
  var serviceSection=document.getElementById(HOME_SECTIONS.SERVICE);
  if(!serviceSection)return;

  serviceSection.classList.add('hex-service-top-section');
});

/* =======================================
   下層ページタイトル共通
======================================= */
hexReady(function(){
  var enTitle=document.querySelector('.page-title-en');
  var heroTitle=document.querySelector('.gc_auto_frame_page_title h1');
  if(!enTitle||!heroTitle)return;
  heroTitle.appendChild(enTitle);
});

/* =======================================
   下層ページタイトル　文言差し替え
======================================= */
hexReady(function(){
  document.querySelectorAll(
    '.gc_auto_frame_page_title .title_font_big_headline'
  ).forEach(function(title){
    var text=title.textContent.trim();
    var label='';

    if(text==='個人のお客様'){
      /* label='個人のお客様'; */
      title.textContent='外構工事をご検討中の方';
    }

    if(text==='ビジネスのお客様'){
      /* label='ビジネスのお客様'; */
      title.textContent='外構パートナーをお探しの方';
    }

    if(label){
      var target=document.createElement('span');
      target.className='hex-page-target';
      target.textContent=label;
      title.parentNode.insertBefore(target,title);
    }
  });
});

/* =======================================
   導入文・アンカーナビをページタイトル内へ移動
======================================= */
hexLoad(function(){
  if(hexShouldHidePageHero())return;
  var hexIntro=document.querySelector('.hex-intro');
  var hexAnchorSource=document.querySelector('.hex-anchor-source');
  var pageTitleContents=document.querySelector(
    '.pagetitle_type.pagetitle_type4 > .contents'
  );

  if(!pageTitleContents)return;

  /* 導入文を移動 */
  if(hexIntro&&!hexIntro.closest('.hex-page-hero-viewport-cover')){
    pageTitleContents.appendChild(hexIntro);
  }

  /* 導入文の下にアンカーナビを移動 */
  if(hexAnchorSource){
    pageTitleContents.appendChild(hexAnchorSource);
  }
});

/* =======================================
   共通フッター レイアウト調整
======================================= */
hexReady(function(){
  hexReplaceTikTokSvgs(document);
  setTimeout(function(){
    hexReplaceTikTokSvgs(document);
  },100);
});
hexReady(function(){
  var hexFooterRetryCount=0;
  var hexFooterRetryLimit=20;

  function hexInitFooter(){
    var areaView=document.getElementById('footer-area-view');
    var footerFrame=document.querySelector('.gc_auto_frame_footer');
    var footerContents=footerFrame
      ?footerFrame.querySelector('.footer_contents')
      :null;
    var companyText=footerFrame
      ?footerFrame.querySelector('.footer_text')
      :null;
    var copyright=footerFrame
      ?footerFrame.querySelector('.footer_copyright')
      :null;

    /* 必要な要素がまだなければ50ms後に再確認 */
    if(
      !areaView||
      !footerFrame||
      !footerContents||
      !companyText||
      !copyright
    ){
      hexFooterRetryCount++;

      if(hexFooterRetryCount<hexFooterRetryLimit){
        setTimeout(hexInitFooter,50);
      }

      return;
    }

    /* Copyrightを英語表記へ変更 */
    copyright.textContent=copyright.textContent
      .replace(/^Copyright\s*/, '© ')
      .replace(
        /\s*\|\s*北陸エクステリア株式会社\s*$/,
        ' Hokuriku Exterior Co., Ltd.'
      );

    /* 生成済みなら終了 */
    if(footerContents.querySelector('.hex-footer-area')){
      return;
    }

    footerFrame.classList.add('hex-footer-frame');

    if(!companyText.querySelector('.footer-company-name')){
      var companyName=document.createElement('div');
      companyName.className='footer-company-name';
      companyName.textContent='北陸エクステリア株式会社';
      companyText.prepend(companyName);
    }

    areaView.textContent='';
    areaView.appendChild(hexCreateFooterArea());
    areaView.classList.add('hex-footer-area');
    footerContents.insertBefore(areaView,copyright);

    hexReplaceTikTokSvgs(document);
    hexCreateFooterSns();
    hexCreateHeaderSns();
    hexCreatePageTopButton();

    setTimeout(function(){
      hexReplaceTikTokSvgs(document);
    },500);
  }

  /* 待ち時間なしで最初の処理を実行 */
  hexInitFooter();

});
function hexCreateFooterSns(){
  var footerFrame=document.querySelector('.gc_auto_frame_footer');
  if(!footerFrame)return;
  var footerLogo=footerFrame.querySelector('.footer_logo');
  if(!footerLogo)return;
  if(footerLogo.querySelector('.hex-footer-sns'))return;
  var sns=hexCreateSnsLinks('hex-footer-sns');
  if(!sns)return;
  footerLogo.appendChild(sns);
}
/* ヘッダーSNSはフッターの再配置を待たず、ヘッダー表示前に用意する。 */
hexReady(function(){hexCreateHeaderSns();});
function hexCreateHeaderSns(retryCount){
  retryCount=retryCount||0;

  /* PCヘッダー用 */
  if(!document.querySelector('.hex-header-sns')){
    var headerSns=hexCreateSnsLinks('hex-header-sns');

    if(headerSns){
      document.body.appendChild(headerSns);
    }
  }

  /* スマホハンバーガーメニュー用 */
  var menu=document.querySelector('.bg_menu_button_popup');

  if(!menu){
    if(retryCount<20){
      setTimeout(function(){
        hexCreateHeaderSns(retryCount+1);
      },50);
    }

    return;
  }

  if(!menu.querySelector('.hex-menu-sns')){
    var menuSns=hexCreateSnsLinks('hex-menu-sns');

    if(menuSns){
      menu.appendChild(menuSns);
    }
  }
}
function hexCreateSnsLinks(className){
  var source=document.querySelector('.ff_sns');
  if(!source)return null;
  var links=source.querySelectorAll('a');
  if(!links.length)return null;
  var wrap=document.createElement('div');
  wrap.className=className;
  for(var i=0;i<links.length;i++){
    var href=links[i].getAttribute('href')||'';
    if(!href)continue;
    if(href.indexOf('tiktok.com')===-1&&href.indexOf('instagram.com')===-1&&href.indexOf('youtube.com')===-1)continue;
    var a=links[i].cloneNode(true);
    a.removeAttribute('onclick');
    a.setAttribute('target','_blank');
    a.setAttribute('rel','noopener noreferrer');
    if(href.indexOf('tiktok.com')!==-1){
      a.setAttribute('aria-label','TikTok');
      a.removeAttribute('data-hex-tiktok-svg');
      hexReplaceTikTokSvg(a);
    }else if(href.indexOf('instagram.com')!==-1){
      a.setAttribute('aria-label','Instagram');
    }else if(href.indexOf('youtube.com')!==-1){
      a.setAttribute('aria-label','YouTube');
    }
    wrap.appendChild(a);
  }
  if(!wrap.children.length)return null;
  return wrap;
}
function hexReplaceTikTokSvgs(scope){
  var links=scope.querySelectorAll(
    '.bg_menu_button_popup .snsbutton_content a[href*="tiktok.com"],'+
    '.ff_contents .ff_sns a[href*="tiktok.com"],'+
    '.hex-header-sns a[href*="tiktok.com"],'+
    '.hex-menu-sns a[href*="tiktok.com"],'+
    '.hex-footer-sns a[href*="tiktok.com"]'
  );
  for(var i=0;i<links.length;i++){
    hexReplaceTikTokSvg(links[i]);
  }
}
function hexReplaceTikTokSvg(link){
  if(!link)return;
  if(link.getAttribute('data-hex-tiktok-svg')==='1')return;
  var holder=link.querySelector('.bg_svg');
  if(!holder){
    holder=document.createElement('div');
    holder.className='bg_svg';
    link.appendChild(holder);
  }
  while(holder.firstChild){
    holder.removeChild(holder.firstChild);
  }
  holder.appendChild(hexCreateTikTokSvg());
  link.setAttribute('data-hex-tiktok-svg','1');
}
function hexCreateTikTokSvg(){
  var ns='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(ns,'svg');
  var defs=document.createElementNS(ns,'defs');
  var mask=document.createElementNS(ns,'mask');
  var rect=document.createElementNS(ns,'rect');
  var path=document.createElementNS(ns,'path');
  var circle=document.createElementNS(ns,'circle');
  var maskId='hex-tiktok-cutout-'+Math.random().toString(36).slice(2);
  svg.setAttribute('viewBox','0 0 64 64');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');
  mask.setAttribute('id',maskId);
  rect.setAttribute('width','64');
  rect.setAttribute('height','64');
  rect.setAttribute('fill','white');
  path.setAttribute('fill','black');
  path.setAttribute('d','M 33,14 V 29.203124 39 c 0,2.761424 -2.238576,5 -5,5 -2.761424,0 -5,-2.238576 -5,-5 0,-2.761424 2.238576,-5 5,-5 0.335898,1.78e-4 0.670924,0.0342 1,0.10156 V 28.054688 C 28.66767,28.021286 28.33399,28.003038 28,28 c -6.075132,0 -11,4.924868 -11,11 0,6.075132 4.924868,11 11,11 6.075132,0 11,-4.924868 11,-11 V 26.222656 C 41.36824,27.838956 43.91931,29 47,29 V 23.933594 22.625 c -1.612274,9.7e-4 -2.886708,-0.454074 -4.253906,-1.308594 v 0.004 C 40.923764,20.18348 39.575784,18.376927 39,16.253906 L 38.6,14 Z');
  circle.setAttribute('cx','32');
  circle.setAttribute('cy','32');
  circle.setAttribute('r','28');
  circle.setAttribute('fill','currentColor');
  circle.setAttribute('mask','url(#'+maskId+')');
  mask.appendChild(rect);
  mask.appendChild(path);
  defs.appendChild(mask);
  svg.appendChild(defs);
  svg.appendChild(circle);
  return svg;
}
function hexCreatePageTopButton(){
  if(document.querySelector('.hex-page-top'))return;
  var button=document.createElement('a');
  button.className='hex-page-top';
  button.href='#header';
  button.setAttribute('aria-label','ページ上部へ戻る');
  var icon=document.createElement('i');
  icon.className='fa-solid fa-arrow-up';
  icon.setAttribute('aria-hidden','true');
  button.appendChild(icon);
  button.addEventListener('click',function(e){
    e.preventDefault();

    if(document.getElementById('gc_auto_body_home')&&
      window.hexHero&&window.hexHero.returnToHero){
      window.hexHero.returnToHero();
      return;
    }
    var target=0;
    if(window.hexOverlapAnchor&&window.hexOverlapAnchor.cancelSnap){
      window.hexOverlapAnchor.cancelSnap();
    }

    /*
     * PCでは進行中のLenis慣性をその場で上書きし、
     * 停止を待たずに上方向への移動を開始する。
     */
    if(
      window.hexMotion&&
      typeof window.hexMotion.scrollTo==='function'
    ){
      window.hexMotion.scrollTo(target,{
        duration:1.05,
        force:true
      });
      return;
    }

    window.scrollTo({
      top:target,
      behavior:'smooth'
    });
  });
  document.body.appendChild(button);
  hexTogglePageTopButton(button);
  ['hex:hero-layout-updated','hex:home-overlap-measured','hex:opening-finished'].forEach(function(name){
    document.addEventListener(name,function(){hexTogglePageTopButton(button);});
  });
  window.addEventListener('hex:viewport-resize',function(){hexTogglePageTopButton(button);});
  window.addEventListener('scroll',function(){
    hexTogglePageTopButton(button);
  });
}
function hexTogglePageTopButton(button){
  var isVisible=(' '+button.className+' ').indexOf(' is-visible ')!==-1;
  var isHome=!!document.getElementById('gc_auto_body_home');
  var hero=isHome?document.querySelector('.hex-hero-wrap'):null;
  var header=parseFloat(getComputedStyle(document.documentElement)
    .getPropertyValue(window.innerWidth<=768?'--header_height_smartphone':'--header_height'))||80;
  var shouldShow=isHome?!!hero&&hero.getBoundingClientRect().bottom<=header:window.scrollY>300;
  button.setAttribute('aria-hidden',shouldShow?'false':'true');
  button.tabIndex=shouldShow?0:-1;
  if(shouldShow&&!isVisible){
    button.className+=' is-visible';
  }else if(!shouldShow&&isVisible){
    button.className=button.className.replace(/\bis-visible\b/g,'').replace(/\s+/g,' ').replace(/^\s+|\s+$/g,'');
  }
}
function hexCreateFooterArea(){
  var area=document.createElement('div');
  var title=document.createElement('h4');
  var text=document.createElement('div');
  var p1=document.createElement('p');
  var p2=document.createElement('p');
  var p3=document.createElement('p');
  var p4=document.createElement('p');
  area.className='footer-area';
  text.className='footer-area-text';
  title.textContent='工事対応エリア';
  var mark1=document.createElement('span');
  var mark2=document.createElement('span');
  mark1.className='footer-area-mark';
  mark2.className='footer-area-mark';
  p1.appendChild(mark1);
  p1.appendChild(document.createTextNode('石川県全域'));
  p2.appendChild(document.createTextNode('金沢市 / 野々市市 / 白山市 / 津幡町 / 内灘町'));
  p2.appendChild(document.createElement('br'));
  p2.appendChild(document.createTextNode('かほく市 / 能美市 / 川北町 / 小松市 / 加賀市'));
  p2.appendChild(document.createElement('br'));
  p2.appendChild(document.createTextNode('羽咋市 / 宝達志水町 / 志賀町 / 中能登町'));
  p2.appendChild(document.createElement('br'));
  p2.appendChild(document.createTextNode('七尾市 / 穴水町 / 能登町 / 輪島市 / 珠洲市'));
  p3.appendChild(mark2);
  p3.appendChild(
    document.createTextNode('富山県・福井県の一部')
  );
  p4.textContent='(状況によりご相談させていただきます)';
  text.appendChild(p1);
  text.appendChild(p2);
  text.appendChild(p3);
  text.appendChild(p4);
  area.appendChild(title);
  area.appendChild(text);
  return area;
}

/* =======================================
   会社情報ページ レイアウト調整
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var body=document.getElementById('gc_auto_body_company');
    var companyBox=null;
    var bgContents=null;
    var historyBlock=null;
    var accessBlock=null;
    var equipmentBlock=null;
    var licenseBlock=null;
    if(!body)return;
    if(body.classList.contains('hex-company-layout-done'))return;
    companyBox=document.querySelector('.publicinfo_company');
    if(!companyBox)return;
    bgContents=companyBox.querySelector('.bg_contents');
    if(!bgContents)return;
    function replaceTextOnly(el,from,to){
      el.childNodes.forEach(function(node){
        if(node.nodeType===3){
          if(node.textContent.trim()===from){
            node.textContent=to;
          }
        }
      });
    }
    function getTitleText(block){
      var title=block.querySelector('.content_title');
      if(!title)return '';
      return title.textContent.trim();
    }
    function makeSectionTitle(text){
      var title=document.createElement('h2');
      title.className='hex-section-title';
      title.textContent=text;
      return title;
    }
    function makeSection(text,type){
      var section=document.createElement('div');
      var title=makeSectionTitle(text);

      section.className=
        'hex-company-section ' +
        'hex-company-section-'+type+' ' +
        'rsp_spacer4';

      section.appendChild(title);
      bgContents.appendChild(section);

      return section;
    }
    function getTextLines(textBox){
      var lines=[];
      var current='';
      function pushLine(){
        var value=current.trim();
        if(value){
          lines.push(value);
        }
        current='';
      }
      function walk(node){
        if(node.nodeType===3){
          current+=node.textContent;
        }
        if(node.nodeType===1){
          if(node.tagName==='BR'){
            pushLine();
          }else{
            node.childNodes.forEach(function(child){
              walk(child);
            });
            if(node.tagName==='DIV'||node.tagName==='P'){
              pushLine();
            }
          }
        }
      }
      textBox.childNodes.forEach(function(node){
        walk(node);
      });
      pushLine();
      return lines;
    }
    function buildPairLayout(block){
      var textBox=block.querySelector('.content_text');
      var lines=[];
      var pairs=[];
      var grid=document.createElement('div');
      if(!textBox)return;
      lines=getTextLines(textBox);
      lines.forEach(function(line){
        var value=line.trim();
        var last=null;
        if(!value)return;
        if(value==='｜'||value==='|')return;
        if(value.indexOf('｜')!==-1||value.indexOf('|')!==-1){
          var parts=value.split(/[｜|]/);
          if(parts.length>1){
            pairs.push({name:parts[0].trim(),count:parts.slice(1).join('').trim()});
          }
        }else{
          if(pairs.length){
            last=pairs[pairs.length-1];
            if(last.name){
              if(!last.count){
                last.count=value;
              }else{
                pairs.push({name:value,count:''});
              }
            }
          }else{
            pairs.push({name:value,count:''});
          }
        }
      });
      grid.className='hex-company-pair-grid';
      pairs.forEach(function(pair){
        var item=document.createElement('div');
        var name=document.createElement('div');
        var count=document.createElement('div');
        if(!pair.name)return;
        item.className='hex-company-pair-item';
        name.className='hex-company-pair-name';
        count.className='hex-company-pair-count';
        name.textContent=pair.name;
        count.textContent=pair.count;
        item.appendChild(name);
        item.appendChild(count);
        grid.appendChild(item);
      });
      textBox.textContent='';
      textBox.appendChild(grid);
    }
    function getHistoryLines(block){
      var textBox=block.querySelector('.content_text');
      if(!textBox)return [];
      return getTextLines(textBox);
    }
    function makeHistoryRow(line){
      var row=document.createElement('div');
      var title=document.createElement('div');
      var text=document.createElement('div');
      var match=line.match(/^(.+?月)[\s　]+(.+)$/);
      row.className='content textcolor_black bordercolor_black';
      title.className='content_title';
      text.className='content_text';
      if(match){
        title.textContent=match[1];
        text.textContent=match[2];
      }else{
        title.textContent=line;
        text.textContent='';
      }
      row.appendChild(title);
      row.appendChild(text);
      return row;
    }
    companyBox.querySelectorAll('h2.title').forEach(function(title){
      title.classList.add('hex-section-title');
      if(title.textContent.trim()==='会社情報'){
        title.textContent='基本情報';
        if(title.nextElementSibling){
          title.nextElementSibling.classList.add('hex-company-main-first-line');
        }
      }
    });
    companyBox.querySelectorAll('.content_title').forEach(function(title){
      var text=title.textContent.trim();
      if(text==='商号'){
        replaceTextOnly(title,'商号','会社名');
      }
      if(text==='取引先'){
        replaceTextOnly(title,'取引先','役員');
      }
      if(text==='取扱いメーカー'){
        replaceTextOnly(title,'取扱いメーカー','創業・設立');
      }
      if(text==='保険'){
        replaceTextOnly(title,'保険','事業所・資材倉庫');
      }
      if(text==='取引先銀行'){
        replaceTextOnly(title,'取引先銀行','主要取引銀行');
      }
      if(text==='加盟団体'){
        replaceTextOnly(title,'加盟団体','設備');
      }
      if(text==='顧問弁護士'){
        replaceTextOnly(title,'顧問弁護士','資格');
      }
    });
    companyBox.querySelectorAll('.content').forEach(function(block){
      var text=getTitleText(block);
      if(text==='沿革'){
        historyBlock=block;
      }
      if(text==='アクセス'){
        accessBlock=block;
      }
      if(text==='設備'){
        equipmentBlock=block;
      }
      if(text==='資格'){
        licenseBlock=block;
      }
    });
    var order=['会社名','代表者','役員','創業・設立','資本金','従業員数','所在地','事業所・資材倉庫','電話番号','FAX','営業時間','定休日','主要取引銀行','適格事業者登録番号','事業内容','許認可','施工エリア'];
    var mainBlocks=[];
    var firstTitle=companyBox.querySelector('h2.hex-section-title');
    var afterNode=firstTitle;
    order.forEach(function(label){
      companyBox.querySelectorAll('.content').forEach(function(block){
        if(getTitleText(block)===label){
          mainBlocks.push(block);
        }
      });
    });
    if(firstTitle){
      if(mainBlocks.length){
        mainBlocks.forEach(function(block){
          afterNode.parentNode.insertBefore(block,afterNode.nextSibling);
          afterNode=block;
        });
      }
    }
    if(equipmentBlock||licenseBlock){
      var infoSection=makeSection('設備・資格情報','info');
      if(equipmentBlock){
        equipmentBlock.remove();
        buildPairLayout(equipmentBlock);
        infoSection.appendChild(equipmentBlock);
      }
      if(licenseBlock){
        licenseBlock.remove();
        buildPairLayout(licenseBlock);
        infoSection.appendChild(licenseBlock);
      }
    }
    if(historyBlock){
      var historyLines=getHistoryLines(historyBlock);
      var historySection=makeSection('沿革','history');
      historyBlock.remove();
      historyLines.forEach(function(line){
        historySection.appendChild(makeHistoryRow(line));
      });
    }
    if(accessBlock){
      var accessSection=makeSection('アクセス','access');
      accessBlock.remove();
      accessSection.appendChild(accessBlock);
      var oldTitle=accessBlock.querySelector('.content_title');
      if(oldTitle){
        oldTitle.style.display='none';
      }
    }

    /* 施工エリアの■をライン用spanに置換 */
    companyBox.querySelectorAll('.content').forEach(function(block){
      if(getTitleText(block)!=='施工エリア')return;

      var textBox=block.querySelector('.content_text');
      if(!textBox)return;

      textBox.innerHTML=textBox.innerHTML.replace(
        /■/g,
        '<span class="hex-company-area-mark"></span>'
      );
    });

    body.classList.add('hex-company-layout-done');
  },100);
});

/* =======================================
   スタッフ紹介
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var original=document.querySelector('.bg_publicinfo_staff');
    if(!original)return;
    var frame=original.closest('[id^="gc_auto_frame_staff_"]')||original.parentNode;
    if(!frame)return;
    if(frame.querySelector('.hex-staff-wrap'))return;
    var wrap=hexCreateStaffWrap(original);
    if(!wrap)return;
    original.insertAdjacentElement('afterend',wrap);
    hexInitStaffCards(wrap);
    hexSetupStaffPageSliders(wrap);
    hexScrollToStaffAnchor(wrap);
    hexStaffPostResize();
    setTimeout(hexStaffPostResize,150);
    setTimeout(hexStaffPostResize,400);
  },100);
});
function hexCreateStaffWrap(original){
  var staffNodes=Array.prototype.slice.call(
    original.querySelectorAll('.staff_content')
  );
  if(staffNodes.length<2)return null;
  var sample=staffNodes[0];
  var noImage=getStaffImage(sample);
  if(!noImage)noImage='';
  var groups=[];
  var groupMap={};
  staffNodes.slice(1).forEach(function(staff){
      var data=getStaffData(staff,noImage);
      if(!data.name)return;
      if(!data.department)return;
      if(!groupMap[data.department]){
        groupMap[data.department]={ name:data.department, description:'', members:[] };
        groups.push(groupMap[data.department]);
      }
      if(data.isLeader&&data.departmentDescription&&!groupMap[data.department].description){
        groupMap[data.department].description=data.departmentDescription;
      }
      groupMap[data.department].members.push(data);
  });
  if(!groups.length)return null;
  var wrap=document.createElement('div');
  wrap.className='hex-staff-wrap';
  groups.forEach(function(group){
      var section=document.createElement('section');
      section.className='hex-staff-section';
      section.style.setProperty('--hex-staff-photo-bg',hexGetStaffGroupColor(group.name));
      var heading=document.createElement('div');
      heading.className='hex-section-action hex-staff-section-heading';
      var title=document.createElement('h3');
      title.className='hex-section-action hex-anchor-target';
      title.textContent=group.name+'　'+group.members.length+'名';
      title.setAttribute('data-staff-department',group.name);
      heading.appendChild(title);
      if(group.description){
        var desc=document.createElement('h4');
        desc.className='hex-section-smalltitle';
        appendTextWithBreaks(desc,group.description);
        heading.appendChild(desc);
      }
      var leaderGrid=document.createElement('div');
      leaderGrid.className='hex-staff-grid hex-staff-leader-grid';
      var memberGrid=document.createElement('div');
      memberGrid.className='hex-staff-grid hex-staff-member-grid';
      var linkButton=createStaffLinkButton(group);
      var hasLeader=false;
      var groupTotal=String(group.members.length).padStart(2,'0');
      group.members.forEach(function(member,index){
        var currentNumber=String(index+1).padStart(2,'0');
        member.number=currentNumber+' | '+groupTotal;
        var card=createStaffCard(member);
        if(member.isLeader){
          hasLeader=true;
          leaderGrid.appendChild(card);
        }else{
          memberGrid.appendChild(card);
        }
      });
      section.appendChild(heading);
      section.appendChild(linkButton);
      if(hasLeader){
        section.className+=' has-leader';
        section.appendChild(leaderGrid);
      }
      if(memberGrid.children.length){
        section.appendChild(memberGrid);
    }
    wrap.appendChild(section);
  });
  return wrap;
}
function hexGetStaffGroupColor(groupName){
  switch(groupName){
    case '役員':return '#db3d30';
    case '営業部':return '#2c8495';
    case '企画設計部':return '#b99a45';
    case '工事部':return '#3b7064';
    default:return '#fff';
  }
}
/* 独立したスタッフページのみ。埋め込み表示は従来の部署・リーダー構造を維持する。 */
function hexSetupStaffPageSliders(wrap){
  if(wrap.closest('.hex-staff-embedded-mode'))return;
  Array.from(wrap.querySelectorAll('.hex-staff-section')).forEach(function(section){
    if(section.querySelector('.hex-staff-slider'))return;
    var grids=Array.from(section.querySelectorAll('.hex-staff-leader-grid,.hex-staff-member-grid'));
    var cards=[];
    grids.forEach(function(grid){
      cards=cards.concat(Array.from(grid.querySelectorAll('.hex-staff-card')));
    });
    if(!cards.length)return;
    var slider=document.createElement('div');
    slider.className='hex-staff-grid hex-staff-slider hex-card-grid hex-card-grid5';
    section.insertBefore(slider,grids[0]);
    cards.forEach(function(card){
      card.classList.remove('is-leader');
      var number=card.querySelector('.hex-staff-number-current');
      if(number)number.textContent='#'+number.textContent.replace(/^#/, '');
      slider.appendChild(card);
    });
    grids.forEach(function(grid){grid.remove();});
    section.classList.remove('has-leader');
    setupResponsiveCardSlider(slider,{pc:'normal',sp:'normal'});
  });
}
function hexScrollToStaffAnchor(wrap){
  var anchorParam=new URLSearchParams(location.search).get('anchor')||'';
  if(!anchorParam)return;

  setTimeout(function(){
    var sections=wrap.getElementsByClassName('hex-staff-section');

    for(var i=0;i<sections.length;i++){
      var title=sections[i].querySelector('.hex-anchor-target');
      if(!title)continue;
      if((title.getAttribute('data-staff-department')||title.textContent).trim()!==anchorParam)continue;

      var target=sections[i];

      function getOffset(){
        var nav=document.querySelector('.hex-anchor-nav');
        return 80+(nav&&nav.dataset.sticky!=='false'?nav.offsetHeight:0);
      }

      var top=
        target.getBoundingClientRect().top+
        window.pageYOffset-
        getOffset();

      window.scrollTo({
        top:top,
        behavior:'smooth'
      });

      window.addEventListener('scrollend',function(){
        var correctedTop=
          target.getBoundingClientRect().top+
          window.pageYOffset-
          getOffset();

        if(Math.abs(window.pageYOffset-correctedTop)>2){
          window.scrollTo({
            top:correctedTop,
            behavior:'auto'
          });
        }
      },{once:true});

      break;
    }
  },500);
}
function createStaffLinkButton(group){
  var wrap=document.createElement('div');
  wrap.className='hex-staff-sp-button-wrap';
  var link=document.createElement('a');
  link.href=hexBuildStaffAnchorUrl(group.name);
  link.target='_parent';
  link.appendChild(document.createTextNode('メンバーを見る'));
  var icon=document.createElement('i');
  icon.className='fa-solid fa-arrow-right';
  icon.setAttribute('aria-hidden','true');
  link.appendChild(icon);
  wrap.appendChild(link);
  return wrap;
}
function hexBuildStaffAnchorUrl(anchorName){
  var host=location.hostname;
  var designSetId=hexGetStaffDesignSetId();
  if(host.indexOf('02sample28.hopweb.net')!==-1){
    if(designSetId){
      return '?gc_design_set_ID='+encodeURIComponent(designSetId)+'&shortname=staff&page_type=staff&anchor='+encodeURIComponent(anchorName);
    }
    return '?shortname=staff&page_type=staff&anchor='+encodeURIComponent(anchorName);
  }
  return '/?p=staff&k=staff&anchor='+encodeURIComponent(anchorName);
}
function hexGetStaffDesignSetId(){
  var match=location.href.match(/[?&]gc_design_set_ID=([^&]+)/);
  if(match&&match[1])return decodeURIComponent(match[1]);
  var links=document.getElementsByTagName('a');
  for(var i=0;i<links.length;i++){
    var href=links[i].getAttribute('href')||'';
    if(href.indexOf('gc_design_set_ID=')===-1)continue;
    var m=href.match(/[?&]gc_design_set_ID=([^&]+)/);
    if(m&&m[1])return decodeURIComponent(m[1]);
  }
  return '';
}
function getStaffImage(staff){
  var image='';
  var nodes=staff.querySelectorAll('*');
  Array.prototype.forEach.call(nodes,function(node){
    if(image)return;
    var style=window.getComputedStyle(node);
    if(!style)return;
    if(!style.backgroundImage)return;
    if(style.backgroundImage==='none')return;
    image=style.backgroundImage;
  });
  return image;
}
function getText(root,selector){
  var el=root.querySelector(selector);
  if(!el)return '';
  return el.textContent.replace(/\s+/g,' ').trim();
}
function getContent(root,selector){
  var el=root.querySelector(selector);
  if(!el)return '';
  return getNodeTextWithBreaks(el).replace(/\n\s*\n/g,'\n').trim();
}
function getNodeTextWithBreaks(node){
  var text='';
  var children=node.childNodes;
  for(var i=0;i<children.length;i++){
    var child=children[i];
    if(child.nodeType===3){
      text+=child.nodeValue;
    }else if(child.nodeType===1){
      if(child.tagName&&child.tagName.toLowerCase()==='br'){
        text+='\n';
      }else{
        text+=getNodeTextWithBreaks(child);
      }
    }
  }
  return text;
}
function removeStartLabel(text,label){
  if(!text)return '';
  if(!label)return text.trim();
  if(text.indexOf(label)===0)text=text.substring(label.length);
  return text.replace(/^\s+/,'').trim();
}
function getCleanText(root,selector,label){
  var text=getText(root,selector);
  return removeStartLabel(text,label);
}
function getCleanContent(root,selector,label){
  var text=getContent(root,selector);
  return removeStartLabel(text,label);
}
function splitLeaderStrength(strength,isLeader){
  var result={ departmentDescription:'', personalStrength:strength };
  if(!isLeader||!strength)return result;
  var parts=strength.split('|');
  if(parts.length>1){
    result.departmentDescription=parts[0].trim();
    result.personalStrength=parts.slice(1).join('|').trim();
  }
  return result;
}
function getStaffData(staff,noImage){
  var name=getText(staff,'.contents_staff_name');
  var rawDepartment=getText(staff,'.contents_staff_department');
  var strength=getCleanContent(staff,'.contents_staff_post','役割・資格');
  var joined=getCleanText(staff,'.contents_staff_hobby','趣味・特技');
  var license=getContent(staff,'.contents_staff_message');
  var parts=rawDepartment.split('|').map(function(v){ return v.trim(); });
  var department=parts[0]||'';
  var position=parts[1]||'';
  var attribute=parts[2]||'';
  var leader=parts[3]||'';
  var isLeader=leader==='代表';
  var leaderStrength=splitLeaderStrength(strength,isLeader);
  var ownImage=getStaffImage(staff);
  var image=ownImage;
  var isNoImage=false;
  if(!image){
    image=noImage;
    isNoImage=true;
  }
  return {
    name:name,
    department:department,
    position:position,
    attribute:attribute,
    isLeader:isLeader,
    departmentDescription:leaderStrength.departmentDescription,
    strength:leaderStrength.personalStrength,
    joined:joined,
    license:license,
    image:image,
    isNoImage:isNoImage
  };
}
function createStaffCard(data){
  var card=document.createElement('article');
  card.className=data.isLeader?'hex-staff-card is-leader':'hex-staff-card';
  if(data.isNoImage)card.className+=' is-noimage';
  var number=document.createElement('span');
  number.className='hex-staff-number';
  var parts=(data.number||'').split('|');
  var current=document.createElement('span');
  current.className='hex-staff-number-current';
  current.textContent=(parts[0]||'').trim();
  var separator=document.createElement('span');
  separator.className='hex-staff-number-separator';
  separator.textContent=' | ';
  var total=document.createElement('span');
  total.className='hex-staff-number-total';
  total.textContent=(parts[1]||'').trim();
  number.appendChild(current);
  number.appendChild(separator);
  number.appendChild(total);
  var photo=document.createElement('div');
  photo.className='hex-staff-photo';
  if(data.image)photo.style.setProperty('--hex-staff-image',data.image);
  var body=document.createElement('div');
  body.className='hex-staff-body';
  var deptTag=document.createElement('p');
  deptTag.className='hex-staff-dept-tag';
  deptTag.textContent='['+data.department+']';
  var head=document.createElement('div');
  head.className='hex-staff-head';
  var name=document.createElement('div');
  name.className='hex-staff-name';
  var roleText=createRoleText(data.position,data.attribute);
  name.textContent=roleText?data.name+' ['+roleText+']':data.name;
  var toggle=document.createElement('button');
  toggle.className='hex-staff-toggle';
  toggle.type='button';
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-label','詳細を開く');
  var icon=document.createElement('i');
  icon.className='fa-solid fa-chevron-down';
  icon.setAttribute('aria-hidden','true');
  toggle.appendChild(icon);
  head.appendChild(name);
  head.appendChild(toggle);
  var joined=document.createElement('p');
  joined.className='hex-staff-joined';
  joined.textContent=data.joined;
  body.appendChild(deptTag);
  body.appendChild(head);
  if(data.joined)body.appendChild(joined);
  if(data.strength||data.license){
    var detail=document.createElement('div');
    detail.className='hex-staff-detail';
    if(data.strength)detail.appendChild(createSimpleTextBlock(data.strength));
    if(data.strength&&data.license)detail.appendChild(createDivider());
    if(data.license)detail.appendChild(createSimpleTextBlock(data.license));
    body.appendChild(detail);
  }
  card.appendChild(number);
  card.appendChild(photo);
  card.appendChild(body);
  return card;
}
function createRoleText(position,attribute){
  var arr=[];
  if(position)arr.push(position);
  if(attribute)arr.push(attribute);
  return arr.join('・');
}
function createDivider(){
  var divider=document.createElement('div');
  divider.className='hex-staff-divider';
  return divider;
}
function createSimpleTextBlock(bodyText){
  var block=document.createElement('div');
  block.className='hex-staff-detail-block';
  var text=document.createElement('p');
  text.className='hex-staff-detail-text';
  appendTextWithBreaks(text,bodyText);
  block.appendChild(text);
  return block;
}
function appendTextWithBreaks(el,text){
  var lines=String(text).split(/\n/);
  for(var i=0;i<lines.length;i++){
    if(i>0)el.appendChild(document.createElement('br'));
    el.appendChild(document.createTextNode(lines[i]));
  }
}
function hexOpenStaffDetail(card){
  var details=card.getElementsByClassName('hex-staff-detail');
  for(var i=0;i<details.length;i++){
    details[i].style.maxHeight='none';
    var height=details[i].scrollHeight;
    details[i].style.maxHeight='0px';
    details[i].offsetHeight;
    details[i].style.maxHeight=(height+60)+'px';
  }
}
function hexCloseStaffDetail(card){
  var details=card.getElementsByClassName('hex-staff-detail');
  for(var i=0;i<details.length;i++){
    details[i].style.maxHeight='0px';
  }
}
function hexInitStaffCards(scope){
  hexResetStaffToggle(scope);
  hexInitStaffToggle(scope);
}
function hexResetStaffToggle(scope){
  var cards=scope.getElementsByClassName('hex-staff-card');
  var isSp=window.innerWidth<=768;
  for(var i=0;i<cards.length;i++){
    cards[i].className=cards[i].className.replace(/\bis-open\b/g,'').replace(/\s+/g,' ').replace(/^\s+|\s+$/g,'');
    if(!isSp){
      cards[i].className+=' is-open';
      hexOpenStaffDetail(cards[i]);
    }else{
      hexCloseStaffDetail(cards[i]);
    }
    var toggle=cards[i].getElementsByClassName('hex-staff-toggle')[0];
    if(toggle){
      if(!isSp){
        toggle.setAttribute('aria-expanded','true');
        toggle.setAttribute('aria-label','詳細を閉じる');
      }else{
        toggle.setAttribute('aria-expanded','false');
        toggle.setAttribute('aria-label','詳細を開く');
      }
    }
  }
  hexStaffPostResize();
}
function hexInitStaffToggle(scope){
  var buttons=scope.getElementsByClassName('hex-staff-toggle');
  for(var i=0;i<buttons.length;i++){
    buttons[i].onclick=function(){
      if(window.innerWidth>768)return;
      var card=hexClosestByClass(this,'hex-staff-card');
      if(!card)return;
      var isOpen=(' '+card.className+' ').indexOf(' is-open ')!==-1;
      if(isOpen){
        card.className=card.className.replace(/\bis-open\b/g,'').replace(/\s+/g,' ').replace(/^\s+|\s+$/g,'');
        this.setAttribute('aria-expanded','false');
        this.setAttribute('aria-label','詳細を開く');
        hexCloseStaffDetail(card);
      }else{
        card.className=card.className+' is-open';
        this.setAttribute('aria-expanded','true');
        this.setAttribute('aria-label','詳細を閉じる');
        hexOpenStaffDetail(card);
      }
      hexStaffPostResize();
      setTimeout(hexStaffPostResize,50);
      setTimeout(hexStaffPostResize,200);
    };
  }
}
function hexStaffPostResize(){
  window.requestAnimationFrame(function(){
    if(
      window.hexMotion&&
      typeof window.hexMotion.refreshLayout==='function'
    ){
      window.hexMotion.refreshLayout();
    }
  });
}
function hexClosestByClass(el,className){
  while(el&&el.nodeType===1){
    if((' '+el.className+' ').indexOf(' '+className+' ')!==-1)return el;
    el=el.parentNode;
  }
  return null;
}
var hexStaffWindowWidth=window.innerWidth;
window.addEventListener('hex:viewport-resize',function(){
  if(window.innerWidth===hexStaffWindowWidth)return;
  hexStaffWindowWidth=window.innerWidth;
  var wraps=document.getElementsByClassName('hex-staff-wrap');
  for(var i=0;i<wraps.length;i++){
    hexResetStaffToggle(wraps[i]);
  }
});

/* =======================================
   私たちについて スタッフ紹介読込
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var target=document.getElementById('hex-staff-area');
    if(!target)return;
    var staffShortname='staff';
    var staffPageType='staff';
    var staffUrl=hexBuildStaffPageUrl(staffShortname,staffPageType);
    if(!staffUrl)return;
    hexLoadEmbeddedStaff(target,staffUrl);
  },100);
});
function hexLoadEmbeddedStaff(target,staffUrl){
  target.classList.add(
    'hex-staff-embedded-mode',
    'is-loading'
  );
  target.classList.remove('is-ready','is-load-error');
  target.setAttribute('aria-busy','true');
  target.dataset.hexStaffReady='0';

  fetch(staffUrl,{
    method:'GET',
    credentials:'same-origin'
  })
  .then(function(response){
    if(!response.ok){
      throw new Error(
        'スタッフページを取得できませんでした: '+
        response.status
      );
    }
    return response.text();
  })
  .then(function(html){
    var parser=new DOMParser();
    var loadedDoc=parser.parseFromString(html,'text/html');
    var loadedOriginal=loadedDoc.querySelector(
      '.bg_publicinfo_staff'
    );

    if(!loadedOriginal){
      throw new Error(
        'スタッフ情報が見つかりませんでした。'
      );
    }

    return hexCreateEmbeddedStaffSource(loadedOriginal);
  })
  .then(function(source){
    var wrap;

    try{
      wrap=hexCreateStaffWrap(source.original);
    }finally{
      if(source.stage.parentNode){
        source.stage.parentNode.removeChild(source.stage);
      }
    }

    if(!wrap){
      throw new Error(
        'スタッフ表示を生成できませんでした。'
      );
    }

    hexAdjustEmbeddedStaffView(wrap);
    target.replaceChildren(wrap);
    hexInitStaffCards(wrap);

    target.classList.remove('is-loading');
    target.classList.add('is-ready');
    target.removeAttribute('aria-busy');
    target.dataset.hexStaffReady='1';

    hexRefreshEmbeddedStaff(target,0);
  })
  .catch(function(error){
    target.classList.remove('is-loading');
    target.classList.add('is-load-error');
    target.removeAttribute('aria-busy');
    target.dataset.hexStaffReady='1';

    console.warn(
      'スタッフ紹介の読込みに失敗しました。',
      error
    );

    hexStaffPostResize();
  });
}
function hexCreateEmbeddedStaffSource(loadedOriginal){
  return new Promise(function(resolve){
    var stage=document.createElement('div');
    var original=document.importNode(loadedOriginal,true);

    stage.className='hex-staff-source-stage';
    stage.setAttribute('aria-hidden','true');
    stage.appendChild(original);
    document.body.appendChild(stage);

    window.requestAnimationFrame(function(){
      resolve({
        stage:stage,
        original:original
      });
    });
  });
}
function hexAdjustEmbeddedStaffView(scope){
  var sections=scope.getElementsByClassName('hex-staff-section');
  for(var i=0;i<sections.length;i++){
    var section=sections[i];
    var button=section.getElementsByClassName('hex-staff-sp-button-wrap')[0];
    var heading=section.getElementsByClassName('hex-staff-section-heading')[0];
    var leader=section.querySelector('.hex-staff-card.is-leader');
    var leaderGrid=section.getElementsByClassName('hex-staff-leader-grid')[0];

    if(button&&heading){
      var link=button.getElementsByTagName('a')[0];
      if(link&&!heading.getElementsByTagName('a')[0]){
        heading.insertBefore(link,heading.children[1]||null);
      }
      if(button.parentNode){
        button.parentNode.removeChild(button);
      }
    }

    /* 埋め込み表示だけ、説明文の下へリーダーカードを入れて1つの面にまとめる。 */
    if(heading&&leaderGrid&&leaderGrid.parentNode!==heading){
      heading.appendChild(leaderGrid);
    }

    if(!leader)continue;

    var head=leader.getElementsByClassName('hex-staff-head')[0];
    var joined=leader.getElementsByClassName('hex-staff-joined')[0];

    if(!head)continue;

    if(joined&&joined.parentNode!==head){
      head.appendChild(joined);
    }
  }
}
function hexRefreshEmbeddedStaff(target,count){
  if(
    window.hexMotion&&
    typeof window.hexMotion.refresh==='function'
  ){
    window.hexMotion.refresh(target);
    window.requestAnimationFrame(function(){
      if(
        window.hexMotion&&
        typeof window.hexMotion.refreshLayout==='function'
      ){
        window.hexMotion.refreshLayout();
      }
    });
    return;
  }

  if(count>=40)return;

  window.setTimeout(function(){
    hexRefreshEmbeddedStaff(target,count+1);
  },100);
}
function hexBuildStaffPageUrl(shortname,pageType){
  var host=location.hostname;
  var designSetId=hexGetDesignSetId();
  if(host.indexOf('02sample28.hopweb.net')!==-1){
    if(!designSetId)return '';
    return '/addon/gartencloud/ajax_gethtml_site_from_db.php?gc_design_set_ID='+encodeURIComponent(designSetId)+'&shortname='+encodeURIComponent(shortname)+'&page_type='+encodeURIComponent(pageType);
  }
  return '/?p='+encodeURIComponent(shortname)+'&k='+encodeURIComponent(pageType);
}
function hexGetDesignSetId(){
  var match=location.href.match(/[?&]gc_design_set_ID=([^&]+)/);
  if(match&&match[1])return decodeURIComponent(match[1]);
  var links=document.getElementsByTagName('a');
  for(var i=0;i<links.length;i++){
    var href=links[i].getAttribute('href')||'';
    if(href.indexOf('gc_design_set_ID=')===-1)continue;
    var m=href.match(/[?&]gc_design_set_ID=([^&]+)/);
    if(m&&m[1])return decodeURIComponent(m[1]);
  }
  return '';
}

/* =======================================
   商品検索
======================================= */
hexReady(function(){
  var input=document.getElementById('hex-product-search-input');
  var button=document.getElementById('hex-product-search-button');
  if(!input||!button)return;

  function searchProduct(){
    var keyword=input.value.trim();
    if(!keyword)return;

    window.open(
      'https://kenzai-search.jp/products/search?q='+encodeURIComponent(keyword),
      '_blank',
      'noopener'
    );
  }

  button.addEventListener('click',searchProduct);

  input.addEventListener('keydown',function(e){
    if(e.key==='Enter'){
      e.preventDefault();
      searchProduct();
    }
  });
});

/* =======================================
   施工事例一覧
======================================= */
hexReady(function(){
  var params=new URLSearchParams(window.location.search);

  /* 本番はp・k、開発環境はshortname・page_type */
  var shortname=params.get('p')||params.get('shortname')||'';
  var pageType=params.get('k')||params.get('page_type')||'';

  /* 施工事例の一覧ページだけ実行 */
  if(shortname!=='work'||pageType!=='work')return;

  var fiveColumnQuery=window.matchMedia('(min-width:1600px)');

  fiveColumnQuery.addEventListener('change',function(){
    window.location.reload();
  });

  /* 1600px未満では何も変更しない */
  if(!fiveColumnQuery.matches)return;

  var root=document.querySelector('#gc_auto_frame_work_3');
  if(!root||root.dataset.hexWork25==='done')return;

  root.dataset.hexWork25='done';

  /* 組み替えが終わるまで一覧を隠す */
  root.classList.add('hex-work-loading');

  var CARD_SELECTOR=
    '.gc_auto_frame_post_index_box_contents_cell_tile';

  var LIST_SELECTOR='.post_index_contents';
  var PAGER_SELECTOR='.bg_page_button';

  var ORIGINAL_LIMIT=24;
  var DISPLAY_LIMIT=25;

  var currentUrl=new URL(window.location.href);
  var currentPage=parseInt(
    currentUrl.searchParams.get('page_no')||'1',
    10
  );

  if(!Number.isFinite(currentPage)||currentPage<1){
    currentPage=1;
  }

  var documentCache=new Map();
  documentCache.set(currentPage,document);

  function getPageNumberFromOnclick(value){
    var match=String(value||'').match(
      /gc_click_page_jump_page_no\([^)]*['"](\d+)['"]\s*\)/
    );

    return match?parseInt(match[1],10):null;
  }

  function getOriginalLastPage(doc){
    var numbers=[1];

    doc.querySelectorAll(
      PAGER_SELECTOR+' [onclick*="gc_click_page_jump_page_no"]'
    ).forEach(function(button){
      var number=getPageNumberFromOnclick(
        button.getAttribute('onclick')
      );

      if(number)numbers.push(number);
    });

    return Math.max.apply(null,numbers);
  }

  function getCards(doc){
    var workRoot=doc.querySelector('#gc_auto_frame_work_3');

    if(!workRoot)return [];

    return Array.from(
      workRoot.querySelectorAll(CARD_SELECTOR)
    );
  }

  function createPageUrl(page){
    var url=new URL(window.location.href);
    url.searchParams.set('page_no',String(page));
    return url;
  }

  function fetchPage(page){
    if(documentCache.has(page)){
      return Promise.resolve(documentCache.get(page));
    }

    return fetch(createPageUrl(page).href,{
      credentials:'same-origin'
    })
    .then(function(response){
      if(!response.ok){
        throw new Error(
          '施工事例ページの取得に失敗しました：'+page
        );
      }

      return response.text();
    })
    .then(function(html){
      var doc=new DOMParser().parseFromString(
        html,
        'text/html'
      );

      documentCache.set(page,doc);
      return doc;
    });
  }

  function goToPage(page){
    window.location.href=createPageUrl(page).href;
  }

  function createPagerButton(options){
    var button=document.createElement('div');
    button.className='page_button';

    if(options.current){
      button.classList.add('pagenow');
    }

    if(options.className){
      button.classList.add(options.className);
    }

    button.innerHTML=options.html;

    if(!options.current&&options.page){
      button.addEventListener('click',function(){
        goToPage(options.page);
      });
    }

    return button;
  }

  function getPagerNumbers(current,total){
    if(total<=7){
      return Array.from(
        {length:total},
        function(_,index){
          return index+1;
        }
      );
    }

    var numbers=[
      1,
      current-1,
      current,
      current+1,
      total
    ]
    .filter(function(number){
      return number>=1&&number<=total;
    })
    .filter(function(number,index,array){
      return array.indexOf(number)===index;
    })
    .sort(function(a,b){
      return a-b;
    });

    var result=[];

    numbers.forEach(function(number,index){
      if(index>0&&number-numbers[index-1]>1){
        result.push('…');
      }

      result.push(number);
    });

    return result;
  }

  function rebuildPager(totalPages){
    var pager=root.querySelector(PAGER_SELECTOR);
    if(!pager)return;

    pager.innerHTML='';

    if(totalPages<=1){
      pager.style.display='none';
      return;
    }

    pager.style.display='';

    if(currentPage>1){
      pager.appendChild(
        createPagerButton({
          page:currentPage-1,
          className:'hex-pager-prev',
          html:
            '<i class="fa-solid fa-arrow-left"></i>'+
            '<span>前へ</span>'
        })
      );
    }

    getPagerNumbers(currentPage,totalPages)
    .forEach(function(number){
      if(number==='…'){
        pager.appendChild(
          createPagerButton({
            className:'omission_button',
            html:'…'
          })
        );
        return;
      }

      pager.appendChild(
        createPagerButton({
          page:number,
          current:number===currentPage,
          html:String(number)
        })
      );
    });

    if(currentPage<totalPages){
      pager.appendChild(
        createPagerButton({
          page:currentPage+1,
          className:'hex-pager-next',
          html:
            '<span>次へ</span>'+
            '<i class="fa-solid fa-arrow-right"></i>'
        })
      );
    }
  }

  var originalLastPage=getOriginalLastPage(document);

  var startIndex=
    (currentPage-1)*DISPLAY_LIMIT;

  var firstOriginalPage=
    Math.floor(startIndex/ORIGINAL_LIMIT)+1;

  var firstOffset=
    startIndex%ORIGINAL_LIMIT;

  /*
  * 25件を表示するために必要な
  * 元ページの範囲を先に計算
  */
  var provisionalLastIndex=
    startIndex+DISPLAY_LIMIT;

  var lastOriginalPage=Math.min(
    Math.floor((provisionalLastIndex-1)/ORIGINAL_LIMIT)+1,
    originalLastPage
  );

  var requiredPages=[];

  for(
    var page=firstOriginalPage;
    page<=lastOriginalPage;
    page++
  ){
    requiredPages.push(page);
  }

  /*
  * 必要ページと最終ページを同時に取得開始
  */
  var cardsPromise=Promise.all(
    requiredPages.map(function(page){
      return fetchPage(page);
    })
  );

  var lastPagePromise=fetchPage(originalLastPage);

  /*
  * 25件分が揃った時点で一覧を表示
  * 最終ページの取得完了は待たない
  */
  cardsPromise
  .then(function(documents){
    var collectedCards=[];

    documents.forEach(function(doc){
      collectedCards=collectedCards.concat(
        getCards(doc)
      );
    });

    var displayCards=collectedCards.slice(
      firstOffset,
      firstOffset+DISPLAY_LIMIT
    );

    var list=root.querySelector(LIST_SELECTOR);
    var pager=root.querySelector(PAGER_SELECTOR);

    if(!list||!pager){
      root.classList.remove('hex-work-loading');
      return;
    }

    Array.from(
      list.querySelectorAll(':scope > '+CARD_SELECTOR)
    ).forEach(function(card){
      card.remove();
    });

    displayCards.forEach(function(card){
      list.insertBefore(
        document.importNode(card,true),
        pager
      );
    });

    /*
    * カードが揃ったらすぐ表示
    */
    root.classList.remove('hex-work-loading');
  })
  .catch(function(error){
    root.classList.remove('hex-work-loading');
    console.error(error);
  });

  /*
  * 最終件数が分かり次第ページャーを再構築
  */
  lastPagePromise
  .then(function(lastDocument){
    var lastPageCount=getCards(lastDocument).length;

    var totalItems=
      (originalLastPage-1)*ORIGINAL_LIMIT+
      lastPageCount;

    var totalDisplayPages=Math.ceil(
      totalItems/DISPLAY_LIMIT
    );

    if(currentPage>totalDisplayPages){
      goToPage(Math.max(totalDisplayPages,1));
      return;
    }

    rebuildPager(totalDisplayPages);
  })
  .catch(function(error){
    /*
    * ページャーはCMS標準の状態を維持
    */
    console.error(error);
  });
});

/* =======================================
   お問い合わせ
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var form=document.getElementById('form_lp_form');
    if(!form)return;

    var titleInput=form.querySelector('input[name="form_lp_title"]');
    var pageTitle=titleInput?titleInput.value:'';
    var validationStarted=false;
    var dialogLocked=false;
    var dialogScrollY=0;
    var dialogObserver=null;
    var dialogObserveTimer=null;
    var dialogCustomizeTimer=null;
    var dialogUnlocking=false;

    function isContactPage(){
      return (
        pageTitle.indexOf('お問い合わせ')!==-1||
        pageTitle.indexOf('お問合わせ')!==-1
      );
    }

    function getLabelText(label){
      if(!label)return'';
      return label.textContent.replace(/\s+/g,'').trim();
    }

    function getDisplayLabel(label){
      label=(label||'').replace(/\s+/g,'').replace('：','').replace(':','').replace('必須','').replace('任意','').trim();
      if(label==='氏名')return'お名前';
      if(label==='ふりがな')return'フリガナ';
      if(label==='〒')return'郵便番号';
      if(label==='建物等')return'建物名・部屋番号';
      if(label==='TEL')return'電話番号';
      if(label==='Eメール')return'メールアドレス';
      return label;
    }

    function isRequiredRow(row){
      if(!row||row.classList.contains('is-hidden'))return false;

      var label=row.getAttribute('data-label')||'';

      if(
        label.indexOf('ハウスメーカー')!==-1||
        label.indexOf('ご紹介者名')!==-1
      ){
        return true;
      }

      if(label.indexOf('必須')!==-1){
        return true;
      }

      var need=row.querySelector('input[type="hidden"][name*="_need"]');
      return need&&need.value==='1';
    }

    function applyFormLabelsAndPlaceholders(){
      var rows=form.querySelectorAll('.hex-form-row');
      rows.forEach(function(row){
        var label=row.getAttribute('data-label')||'';
        var displayLabel=getDisplayLabel(label);
        var labelEl=row.querySelector('.gc_form_lp_label');
        var field=row.querySelector('input:not([type="hidden"]),textarea');

        if(labelEl){
          var oldNeed=labelEl.querySelector('.gc_form_lp_label_need');
          if(oldNeed){
            oldNeed.remove();
          }

          var oldBadge=labelEl.querySelector('.hex-form-badge');
          if(oldBadge){
            oldBadge.remove();
          }

          var oldText=labelEl.querySelector('.hex-form-label-text');
          if(oldText){
            oldText.remove();
          }

          Array.prototype.slice.call(labelEl.childNodes).forEach(function(node){
            if(node.nodeType===3){
              node.remove();
            }
          });

          var required=isRequiredRow(row);

          var badge=document.createElement('span');
          badge.className=required?'hex-form-badge is-required':'hex-form-badge is-optional';
          badge.textContent=required?'必須':'任意';

          var text=document.createElement('span');
          text.className='hex-form-label-text';
          text.textContent=displayLabel;

          labelEl.appendChild(badge);
          labelEl.appendChild(text);
        }

        if(!field)return;

        if(label.indexOf('会社名')>-1){
          field.setAttribute('placeholder','法人の方のみご記入ください。');
        }

        if(label.indexOf('氏名')>-1){
          field.setAttribute('placeholder','山田　太郎');
        }

        if(label.indexOf('ふりがな')>-1){
          field.setAttribute('placeholder','ヤマダ　タロウ');
        }

        if(label.indexOf('〒')>-1){
          field.setAttribute('placeholder','123-4567');
        }

        if(label.indexOf('TEL')>-1){
          field.setAttribute('placeholder','090-1234-5678');
        }

        if(label.indexOf('Eメール')>-1){
          field.setAttribute('placeholder','sample@example.com');
        }

        if(label.indexOf('ハウスメーカー')>-1){
          field.setAttribute('placeholder','分からない場合は不明とご記入ください。');
        }

        if(label.indexOf('施工先住所')>-1){
          field.setAttribute('placeholder','現住所と異なる場合のみご記入ください。');
        }

        if(label.indexOf('新築引渡し予定時期')>-1){
          field.setAttribute('placeholder','例）2020年3月頃');
        }

        if(label.indexOf('ご紹介者名')>-1){
          field.setAttribute('placeholder','例）◯◯ホーム　山田様');
        }
      });
    }

    function wrapRows(){
      var children=Array.prototype.slice.call(form.children);
      children.forEach(function(el){
        if(!el.classList||!el.classList.contains('gc_form_lp_label'))return;
        if(el.parentNode.classList&&el.parentNode.classList.contains('hex-form-row'))return;
        var data=el.nextElementSibling;
        if(!data||!data.classList||!data.classList.contains('gc_form_lp_data'))return;
        var row=document.createElement('div');
        row.className='hex-form-row';
        row.setAttribute('data-label',getLabelText(el));
        form.insertBefore(row,el);
        row.appendChild(el);
        row.appendChild(data);
      });
    }

    function findRow(keyword){
      var rows=form.querySelectorAll('.hex-form-row');
      for(var i=0;i<rows.length;i++){
        var label=rows[i].getAttribute('data-label')||'';
        if(label.indexOf(keyword)!==-1)return rows[i];
      }
      return null;
    }

    function setRowVisible(row,visible){
      if(!row)return;
      row.classList.toggle('is-hidden',!visible);
      if(!visible)row.classList.remove('is-required-empty');
    }

    function getCheckedValue(row){
      if(!row)return'';
      var checked=row.querySelector('input[type="radio"]:checked');
      return checked?checked.value:'';
    }

    function setupRequirementSwitch(){
      if(!isContactPage())return;
      var requirementRow=findRow('ご要件');
      var houseMakerRow=findRow('ハウスメーカー');
      var yearsRow=findRow('入居年数');
      var addressRow=findRow('施工先住所');
      var deliveryRow=findRow('新築引渡し予定時期')||findRow('新築引渡し予定日');
      var drawingRow=findRow('図面');

      function update(){
        var value=getCheckedValue(requirementRow);
        var isNew=value.indexOf('新築')!==-1;
        var isReform=value.indexOf('部分')!==-1||value.indexOf('リフォーム')!==-1||value.indexOf('単体')!==-1;
        setRowVisible(houseMakerRow,isNew||isReform);
        setRowVisible(yearsRow,isNew||isReform);
        setRowVisible(addressRow,isNew||isReform);
        setRowVisible(drawingRow,isNew||isReform);
        setRowVisible(deliveryRow,isNew);
        updateRequiredEmptyState();
        applyFormLabelsAndPlaceholders();
      }

      if(requirementRow){
        var radios=requirementRow.querySelectorAll('input[type="radio"]');
        radios.forEach(function(radio){
          radio.addEventListener('change',update);
        });
      }
      update();
    }

    function setupReferralSwitch(){
      if(!isContactPage())return;
      var sourceRow=findRow('当社を知ったきっかけ');
      var nameRow=findRow('ご紹介');
      if(!sourceRow||!nameRow)return;

      function update(){
        var show=false;
        var checks=sourceRow.querySelectorAll('input[type="checkbox"]');
        checks.forEach(function(check){
          if(!check.checked)return;
          var label=check.parentNode?check.parentNode.textContent.replace(/\s+/g,'').trim():'';
          if(label.indexOf('ハウスメーカー')!==-1||label.indexOf('知人')!==-1||label.indexOf('友人')!==-1)show=true;
        });
        setRowVisible(nameRow,show);
        updateRequiredEmptyState();
        applyFormLabelsAndPlaceholders();
      }

      var checks=sourceRow.querySelectorAll('input[type="checkbox"]');
      checks.forEach(function(check){
        check.addEventListener('change',update);
      });
      update();
    }

    function setupHouseMakerNote(){
      var row=findRow('ハウスメーカー');
      if(!row)return;

      if(row.querySelector('.hex-housemaker-note'))return;

      var data=row.querySelector('.gc_form_lp_data');
      if(!data)return;

      var note=document.createElement('div');
      note.className='hex-housemaker-note';
      note.textContent='※ 弊社お取引先との関係上、場合によっては直接お請けできないことがあるため、ご記入をお願いいたします。';

      data.appendChild(note);
    }

    function setupFormNotice(){
      var row=findRow('確認事項');
      if(!row)return;

      if(row.querySelector('.hex-form-notice'))return;

      var data=row.querySelector('.gc_form_lp_data');
      if(!data)return;

      var notice=document.createElement('div');
      notice.className='hex-form-notice';

      notice.innerHTML=
        '<p>・内容によりご回答までお時間をいただく場合があります。</p>'+
        '<p>・必要に応じてお電話でご連絡させていただく場合があります。</p>';

      data.insertBefore(notice,data.firstChild);
    }

    function setupFileInputClickArea(){
      var files=form.querySelectorAll('.hex-form-row[data-label*="添付ファイル"] input[type="file"]');
      files.forEach(function(file){
        file.addEventListener('click',function(e){
          var rect=file.getBoundingClientRect();
          var x=e.clientX-rect.left;
          if(x>130){
            e.preventDefault();
            e.stopPropagation();
            if(e.stopImmediatePropagation)e.stopImmediatePropagation();
          }
        },true);
      });
    }

    function isRowEmpty(row){
      var data=row.querySelector('.gc_form_lp_data');
      if(!data)return false;

      var radios=data.querySelectorAll('input[type="radio"]:not(:disabled)');
      if(radios.length){
        for(var i=0;i<radios.length;i++){
          if(radios[i].checked)return false;
        }
        return true;
      }

      var checks=data.querySelectorAll('input[type="checkbox"]:not(:disabled)');
      if(checks.length){
        for(var j=0;j<checks.length;j++){
          if(checks[j].checked)return false;
        }
        return true;
      }

      var fields=data.querySelectorAll('input:not([type="hidden"]):not(:disabled),select:not(:disabled),textarea:not(:disabled)');
      for(var k=0;k<fields.length;k++){
        if((fields[k].value||'').trim()!=='')return false;
      }
      return true;
    }

    function getRequiredErrors(){
      var errors=[];
      var rows=form.querySelectorAll('.hex-form-row');
      rows.forEach(function(row){
        if(!isRequiredRow(row))return;
        if(!isRowEmpty(row))return;
        var label=row.getAttribute('data-label')||'';
        label=getDisplayLabel(label);
        errors.push({label:label,row:row});
      });
      return errors;
    }

    function updateRequiredEmptyState(){
      if(!validationStarted)return;
      var rows=form.querySelectorAll('.hex-form-row');
      rows.forEach(function(row){
        if(!isRequiredRow(row)){
          row.classList.remove('is-required-empty');
          return;
        }
        row.classList.toggle('is-required-empty',isRowEmpty(row));
      });
    }

    function setupRequiredEmptyState(){
      var rows=form.querySelectorAll('.hex-form-row');
      rows.forEach(function(row){
        var fields=row.querySelectorAll('input,select,textarea');
        fields.forEach(function(field){
          field.addEventListener('input',updateRequiredEmptyState);
          field.addEventListener('change',updateRequiredEmptyState);
        });
      });
    }

    function isDialogVisible(){
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      var box=document.getElementById('gc_auto_frame_lp_form_dialog_box');
      if(!dialog||!box)return false;
      if(getComputedStyle(dialog).display==='none'||getComputedStyle(box).display==='none')return false;
      return !!box.querySelector('.gc_dialog_lp_form_line');
    }

    function lockDialogView(){
      if(dialogLocked||dialogUnlocking)return;
      if(!isDialogVisible())return;
      dialogLocked=true;
      dialogScrollY=window.pageYOffset||document.documentElement.scrollTop||0;
      document.body.classList.add('hex-form-dialog-open');
      document.body.style.position='fixed';
      document.body.style.top='-'+dialogScrollY+'px';
      document.body.style.left='0';
      document.body.style.right='0';
      document.body.style.width='100%';
    }

    function stopDialogWatch(){
      clearTimeout(dialogCustomizeTimer);
      clearTimeout(dialogObserveTimer);
      if(dialogObserver){
        dialogObserver.disconnect();
        dialogObserver=null;
      }
    }

    function unlockDialogView(){
      var scrollY=dialogScrollY||0;
      dialogLocked=false;
      dialogUnlocking=true;
      stopDialogWatch();
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      if(dialog){
        dialog.classList.remove('hex-dialog-visible');
      }
      document.body.classList.remove('hex-form-dialog-open');
      document.body.style.position='';
      document.body.style.top='';
      document.body.style.left='';
      document.body.style.right='';
      document.body.style.width='';
      document.body.style.overflow='';
      window.scrollTo(0,scrollY);
      setTimeout(function(){
        document.body.classList.remove('hex-form-dialog-open');
        document.body.style.position='';
        document.body.style.top='';
        document.body.style.left='';
        document.body.style.right='';
        document.body.style.width='';
        document.body.style.overflow='';
      },300);
      setTimeout(function(){
        dialogUnlocking=false;
      },1000);
    }

    function normalizeDialogLines(box){
      var lines=box.querySelectorAll('.gc_dialog_lp_form_line');
      lines.forEach(function(line){
        var label=line.querySelector('.gc_dialog_lp_form_label');
        var value=line.querySelector('.gc_dialog_lp_form_value');
        if(!label||!value)return;
        var labelText=label.textContent.replace(/\s+/g,'').replace('：','').replace(':','').trim();
        var valueText=value.textContent.replace(/\s+/g,'').trim();
        label.textContent=getDisplayLabel(labelText);
        if(valueText===''||valueText==='選択されていません'){
          line.classList.add('is-empty');
        }else{
          line.classList.remove('is-empty');
        }
        if(labelText.indexOf('添付ファイル')!==-1&&valueText===''){
          line.classList.add('is-empty');
        }
      });
    }

    function ensureDialogHead(wrap){
      if(!wrap.querySelector('.hex-dialog-confirm-title')){
        var title=document.createElement('h3');
        title.className='hex-dialog-confirm-title';
        title.textContent='入力内容の確認';
        wrap.insertBefore(title,wrap.firstChild);
      }

      if(!wrap.querySelector('.hex-dialog-confirm-lead')){
        var lead=document.createElement('p');
        lead.className='hex-dialog-confirm-lead';
        lead.textContent='内容をご確認のうえ、問題がなければ送信してください。';
        var titleEl=wrap.querySelector('.hex-dialog-confirm-title');
        if(titleEl&&titleEl.nextSibling){
          wrap.insertBefore(lead,titleEl.nextSibling);
        }else{
          wrap.appendChild(lead);
        }
      }
    }

    function wrapFormMotionButton(button,type){
      var parent;
      var motionWrap;

      if(!button)return null;

      parent=button.parentElement;
      if(
        parent&&
        parent.classList.contains('hex-form-button-motion-wrap')
      ){
        return parent;
      }

      motionWrap=document.createElement('div');
      motionWrap.className=
        'hex-form-button-motion-wrap '+
        'is-'+type;

      button.parentNode.insertBefore(motionWrap,button);
      motionWrap.appendChild(button);

      return motionWrap;
    }

    function setupInputButtonMotion(){
      wrapFormMotionButton(
        document.getElementById('form_lp_form_button'),
        'input'
      );
    }

    function setupDialogButtonMotion(scope){
      var dialog=document.getElementById(
        'gc_auto_frame_lp_form_dialog'
      );
      var area=dialog||scope;

      if(!area)return;

      var buttons=area.querySelectorAll(
        '.gc_auto_frame_lp_form_box_button_round'
      );

      buttons.forEach(function(button,index){
        var motionWrap=wrapFormMotionButton(
          button,
          'dialog'
        );

        if(!motionWrap)return;

        motionWrap.classList.toggle(
          'is-dialog-back',
          index===0
        );
        motionWrap.classList.toggle(
          'is-dialog-submit',
          index===buttons.length-1
        );
      });
    }

    function customizeDialog(){
      if(dialogUnlocking)return;
      var box=document.getElementById('gc_auto_frame_lp_form_dialog_box');
      if(!box)return;

      var existingWrap=box.querySelector('.hex-dialog-confirm');
      if(existingWrap){
        normalizeDialogLines(existingWrap);
        ensureDialogHead(existingWrap);
        setupDialogButtonMotion(box);
        box.classList.add('hex-dialog-ready');
        var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
        if(dialog){
          dialog.classList.add('hex-dialog-visible');
        }
        return;
      }

      var lines=box.querySelectorAll('.gc_dialog_lp_form_line');
      if(!lines.length)return;

      normalizeDialogLines(box);

      var wrap=document.createElement('div');
      wrap.className='hex-dialog-confirm';

      while(box.firstChild){
        wrap.appendChild(box.firstChild);
      }

      ensureDialogHead(wrap);
      box.appendChild(wrap);
      setupDialogButtonMotion(box);
      box.classList.add('hex-dialog-ready');
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      if(dialog){
        dialog.classList.add('hex-dialog-visible');
      }
    }

    function scheduleDialogCustomize(){
      if(dialogUnlocking)return;
      clearTimeout(dialogCustomizeTimer);
      dialogCustomizeTimer=setTimeout(function(){
        if(dialogUnlocking)return;
        customizeDialog();
        if(isDialogVisible()){
          lockDialogView();
        }
      },10);
    }

    function observeDialog(){
      if(dialogObserver)return;
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      var box=document.getElementById('gc_auto_frame_lp_form_dialog_box');
      var target=dialog||box;

      if(!target){
        dialogObserveTimer=setTimeout(observeDialog,80);
        return;
      }

      dialogObserver=new MutationObserver(function(){
        if(dialogUnlocking)return;
        scheduleDialogCustomize();
      });

      dialogObserver.observe(target,{
        childList:true,
        subtree:true,
        attributes:true
      });
    }

    function startDialogWatch(){
      dialogUnlocking=false;
      stopDialogWatch();
      observeDialog();
      scheduleDialogCustomize();
      setTimeout(scheduleDialogCustomize,80);
      setTimeout(scheduleDialogCustomize,240);
    }

    function setupRequiredMessage(){
      if(typeof gc_click_open_dialog_lp_form!=='function')return;
      if(gc_click_open_dialog_lp_form.hexWrapped)return;

      var original=gc_click_open_dialog_lp_form;

      gc_click_open_dialog_lp_form=function(){
        validationStarted=true;
        updateRequiredEmptyState();

        var errors=getRequiredErrors();

        if(errors.length){
          var message='<strong>未入力の必須項目があります。</strong><br><br>';
          errors.forEach(function(error){
            message+='・'+error.label+'<br>';
          });
          o7cms_show_message(message);
          setTimeout(function(){
            errors[0].row.scrollIntoView({
              behavior:'smooth',
              block:'center'
            });
          },50);
          return false;
        }

        var result=original();
        startDialogWatch();
        return result;
      };

      gc_click_open_dialog_lp_form.hexWrapped=true;
    }

    function blockInputOuterClick(e){
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      var formBg=document.querySelector('.gc_auto_frame_lp_form_bg');
      var formBody=document.getElementById('gc_auto_frame_lp_form_body');
      var formEl=document.getElementById('form_lp_form');
      var formButton=document.getElementById('form_lp_form_button');

      if(!formEl)return;
      if(dialog&&dialog.classList.contains('hex-dialog-visible'))return;

      if(formEl.contains(e.target))return;
      if(formButton&&formButton.contains(e.target))return;

      if(e.target.closest('.o7cms_message_box'))return;
      if(e.target.closest('.o7cms_message'))return;
      if(e.target.closest('[id*="message"]'))return;
      if(e.target.closest('[class*="message"]'))return;
      if(e.target.closest('header'))return;
      if(e.target.closest('#header'))return;
      if(e.target.closest('[class*="header"]'))return;
      if(e.target.closest('.bg_menu_button_popup'))return;
      if(e.target.closest('a'))return;
      if(e.target.closest('button'))return;

      if(
        (formBg&&formBg.contains(e.target))||
        (formBody&&formBody.contains(e.target))
      ){
        e.preventDefault();
        e.stopPropagation();
        if(e.stopImmediatePropagation)e.stopImmediatePropagation();
      }
    }
    document.addEventListener('click',blockInputOuterClick,true);

    document.addEventListener('click',function(e){
      var dialog=document.getElementById('gc_auto_frame_lp_form_dialog');
      var box=document.getElementById('gc_auto_frame_lp_form_dialog_box');

      if(!dialog||!box)return;
      if(!dialog.classList.contains('hex-dialog-visible'))return;

      if(box.contains(e.target))return;
      if(e.target.closest('.gc_auto_frame_lp_form_dialog_buttons'))return;

      e.preventDefault();
      e.stopPropagation();
      if(e.stopImmediatePropagation)e.stopImmediatePropagation();
    },true);

    document.addEventListener('click',function(e){
      var text=(e.target.textContent||'').replace(/\s+/g,'').trim();

      if(text.indexOf('修正')!==-1||text.indexOf('戻る')!==-1||text.indexOf('閉じる')!==-1){
        unlockDialogView();
        setTimeout(unlockDialogView,80);
        setTimeout(unlockDialogView,300);
        setTimeout(unlockDialogView,700);
        return;
      }

      if(dialogLocked&&!dialogUnlocking){
        setTimeout(scheduleDialogCustomize,10);
      }
    });

    window.addEventListener('pageshow',function(){
      unlockDialogView();
    });

    window.addEventListener('popstate',function(){
      setTimeout(unlockDialogView,80);
    });

    wrapRows();
    setupRequirementSwitch();
    setupReferralSwitch();
    setupHouseMakerNote();
    setupFormNotice();
    applyFormLabelsAndPlaceholders();
    setupFileInputClickArea();
    setupRequiredEmptyState();
    setupRequiredMessage();
    setupInputButtonMotion();
    form.classList.add('hex-form-ready');
  },300);
});

/* =======================================
   よくある質問
======================================= */
hexLoad(function(){
  setTimeout(function(){
    var faq=document.querySelector('.publicinfo_qanda');
    if(!faq)return;
    var items=faq.querySelectorAll('.qanda_content');
    items.forEach(function(item){
      var inputs=item.getElementsByTagName('input');
      var answers=item.getElementsByClassName('bg_answer_qa');
      if(!inputs.length)return;
      if(!answers.length)return;
      var input=inputs[0];
      var answer=answers[0];
      answer.style.overflow='hidden';
      answer.style.transition='height .75s cubic-bezier(.22,1,.36,1),opacity .55s ease';
      function updateArrow(){
        if(input.checked){
          item.classList.add('is-open');
        }else{
          item.classList.remove('is-open');
        }
      }
      function openAnswer(){
        updateArrow();
        answer.style.height='0px';
        answer.style.opacity='0';
        requestAnimationFrame(function(){
          answer.style.height=answer.scrollHeight+'px';
          answer.style.opacity='1';
        });
      }
      function closeAnswer(){
        updateArrow();
        answer.style.height='0px';
        answer.style.opacity='0';
      }
      if(input.checked){
        item.classList.add('is-open');
        answer.style.height='auto';
        answer.style.opacity='1';
      }else{
        item.classList.remove('is-open');
        answer.style.height='0px';
        answer.style.opacity='0';
      }
      input.addEventListener('change',function(){
        if(input.checked){
          openAnswer();
        }else{
          closeAnswer();
        }
      });
      answer.addEventListener('transitionend',function(e){
        if(e.propertyName!=='height')return;
        if(input.checked){
          answer.style.height='auto';
        }
      });
    });
  },100);
});

/* =======================================
   旧お問い合わせリンク書き換え
======================================= */
hexReady(function(){
  var contactView={
    dataset:{
      type:'internal',
      shortname:'contact',
      pagetype:'contact',
      anchor:''
    }
  };

  var contactUrl=window.hexBuildUrl(contactView);
  if(!contactUrl)return;

  document.querySelectorAll('a[href]').forEach(function(link){
    var url=null;

    try{
      url=new URL(link.getAttribute('href'),location.origin);
    }catch(e){
      return;
    }

    if(
      url.searchParams.get('blogid')==='6'&&
      url.searchParams.get('catid')==='29'
    ){
      link.href=contactUrl;
    }
  });
});

/* =======================================
   営業日カレンダー
======================================= */
hexLoad(function(){
  var target=document.getElementById('hex-calendar-area');
  if(!target)return;
  if(target.classList.contains('hex-calendar-ready'))return;

  var weekLabels=['日','月','火','水','木','金','土'];

  var config={
    startMonth:'',
    endMonth:'',
    closedDates:[],
    closedRanges:[],
    events:[]
  };

  /* 全角数字を半角数字に変換 */
  function normalizeNumbers(value){
    return String(value||'').replace(/[０-９]/g,function(character){
      return String.fromCharCode(
        character.charCodeAt(0)-0xFEE0
      );
    });
  }

  /* 年月をYYYY-MM形式に変換 */
  function normalizeMonth(value){
    var normalized=normalizeNumbers(value)
      .replace(/\s+/g,'')
      .trim();

    var match=normalized.match(/^(\d{4})\/(\d{1,2})$/);
    if(!match)return '';

    var year=Number(match[1]);
    var month=Number(match[2]);

    if(month<1||month>12)return '';

    return (
      year+'-'+
      String(month).padStart(2,'0')
    );
  }

  /* 日付をYYYY-MM-DD形式に変換 */
  function normalizeDate(value){
    var normalized=normalizeNumbers(value)
      .replace(/\s+/g,'')
      .trim();

    var match=normalized.match(
      /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
    );

    if(!match)return '';

    var year=Number(match[1]);
    var month=Number(match[2]);
    var date=Number(match[3]);
    var testDate=new Date(year,month-1,date);

    if(
      testDate.getFullYear()!==year||
      testDate.getMonth()!==month-1||
      testDate.getDate()!==date
    ){
      return '';
    }

    return (
      year+'-'+
      String(month).padStart(2,'0')+'-'+
      String(date).padStart(2,'0')
    );
  }

  /* 期間を開始・終了に分割 */
  function parseRange(value,normalizer){
    var normalized=normalizeNumbers(value).trim();

    var values=normalized.split(/\s*[-－]\s*/);
    if(values.length!==2)return null;

    var start=normalizer(values[0]);
    var end=normalizer(values[1]);

    if(!start||!end)return null;
    if(start>end)return null;

    return {
      start:start,
      end:end
    };
  }

  /* 設定文を行単位で取得 */
  function getSettingLines(){
    var lines=[];
    var paragraphs=target.querySelectorAll('p');

    if(paragraphs.length){
      paragraphs.forEach(function(paragraph){
        var paragraphText=
          paragraph.innerText||
          paragraph.textContent||
          '';

        paragraphText.split(/\r?\n/).forEach(function(line){
          var value=line.trim();

          if(value){
            lines.push(value);
          }
        });
      });

      return lines;
    }

    var targetText=
      target.innerText||
      target.textContent||
      '';

    targetText.split(/\r?\n/).forEach(function(line){
      var value=line.trim();

      if(value){
        lines.push(value);
      }
    });

    return lines;
  }

  /* DIV内の設定を読み取る */
  function parseCalendarSettings(){
    var lines=getSettingLines();

    lines.forEach(function(line){
      var parts=line.split(/[｜|]/).map(function(part){
        return part.trim();
      });

      var type=parts[0];

      if(type==='表示期間'){
        var monthRange=parseRange(
          parts[1]||'',
          normalizeMonth
        );

        if(monthRange){
          config.startMonth=monthRange.start;
          config.endMonth=monthRange.end;
        }

        return;
      }

      if(type==='定休日'){
        parts.slice(1).forEach(function(value){
          var dateKey=normalizeDate(value);

          if(
            dateKey&&
            config.closedDates.indexOf(dateKey)===-1
          ){
            config.closedDates.push(dateKey);
          }
        });

        return;
      }

      if(type==='大型連休'){
        var closedRange=parseRange(
          parts[1]||'',
          normalizeDate
        );

        if(!closedRange)return;

        config.closedRanges.push({
          start:closedRange.start,
          end:closedRange.end,
          label:parts.slice(2).join('｜').trim()||
            '大型連休'
        });

        return;
      }

      if(type==='イベント'){
        var eventDate=normalizeDate(parts[1]||'');

        if(!eventDate)return;

        config.events.push({
          date:eventDate,
          label:parts.slice(2).join('｜').trim()||
            'イベント'
        });
      }
    });

    config.closedDates.sort();

    config.closedRanges.sort(function(a,b){
      return a.start.localeCompare(b.start);
    });

    config.events.sort(function(a,b){
      return a.date.localeCompare(b.date);
    });
  }

  parseCalendarSettings();

  /* 表示期間が未設定の場合 */
  if(!config.startMonth||!config.endMonth){
    target.textContent=
      '営業日カレンダーの表示期間が設定されていません。';

    target.classList.add('hex-calendar-setting-error');
    return;
  }

  function parseMonth(value){
    var parts=value.split('-');

    return (
      Number(parts[0])*12+
      Number(parts[1])-1
    );
  }

  function getMonthData(monthIndex){
    return {
      year:Math.floor(monthIndex/12),
      month:monthIndex%12
    };
  }

  function formatDateKey(year,month,date){
    return (
      year+'-'+
      String(month+1).padStart(2,'0')+'-'+
      String(date).padStart(2,'0')
    );
  }

  function formatShortDate(value){
    var parts=value.split('-');

    return (
      Number(parts[1])+'/'+
      Number(parts[2])
    );
  }

  function formatRange(range){
    return (
      formatShortDate(range.start)+
      '〜'+
      formatShortDate(range.end)
    );
  }

  function getClosedRange(dateKey){
    for(var i=0;i<config.closedRanges.length;i++){
      var range=config.closedRanges[i];

      if(dateKey>=range.start&&dateKey<=range.end){
        return range;
      }
    }

    return null;
  }

  function getEvent(dateKey){
    for(var i=0;i<config.events.length;i++){
      if(config.events[i].date===dateKey){
        return config.events[i];
      }
    }

    return null;
  }

  function isClosedDate(dateKey){
    return config.closedDates.indexOf(dateKey)!==-1;
  }

  function isRangeInMonth(range,year,month){
    var monthStart=formatDateKey(year,month,1);
    var lastDate=new Date(year,month+1,0).getDate();
    var monthEnd=formatDateKey(year,month,lastDate);

    return (
      range.start<=monthEnd&&
      range.end>=monthStart
    );
  }

  function isEventInMonth(event,year,month){
    var prefix=
      year+'-'+
      String(month+1).padStart(2,'0')+'-';

    return event.date.indexOf(prefix)===0;
  }

  function createLegendItem(type,text){
    var item=document.createElement('li');
    var symbol=document.createElement('span');
    var label=document.createElement('span');

    item.className='hex-calendar-legend-item';
    symbol.className=
      'hex-calendar-legend-symbol '+type;
    label.className='hex-calendar-legend-label';
    label.textContent=text;

    item.appendChild(symbol);
    item.appendChild(label);

    return item;
  }

  var startMonth=parseMonth(config.startMonth);
  var endMonth=parseMonth(config.endMonth);
  var today=new Date();

  var currentMonth=
    today.getFullYear()*12+
    today.getMonth();

  if(currentMonth<startMonth){
    currentMonth=startMonth;
  }

  if(currentMonth>endMonth){
    currentMonth=endMonth;
  }

  target.textContent='';
  target.classList.add('hex-calendar-ready');

  var calendar=document.createElement('div');
  var header=document.createElement('div');
  var prevButton=document.createElement('button');
  var monthTitle=document.createElement('div');
  var nextButton=document.createElement('button');
  var weekdays=document.createElement('div');
  var days=document.createElement('div');
  var legend=document.createElement('ul');

  calendar.className='hex-calendar';
  header.className='hex-calendar-header';
  prevButton.className=
    'hex-calendar-button hex-calendar-prev';
  monthTitle.className='hex-calendar-title';
  nextButton.className=
    'hex-calendar-button hex-calendar-next';
  weekdays.className='hex-calendar-weekdays';
  days.className='hex-calendar-days';
  legend.className='hex-calendar-legend';

  prevButton.type='button';
  nextButton.type='button';

  prevButton.setAttribute(
    'aria-label',
    '前月を表示'
  );

  nextButton.setAttribute(
    'aria-label',
    '翌月を表示'
  );

  var prevIcon=document.createElement('i');
  var nextIcon=document.createElement('i');

  prevIcon.className='fa-solid fa-angle-left';
  nextIcon.className='fa-solid fa-angle-right';

  prevButton.appendChild(prevIcon);
  nextButton.appendChild(nextIcon);

  weekLabels.forEach(function(labelText,index){
    var label=document.createElement('div');

    label.className='hex-calendar-weekday';

    if(index===0){
      label.classList.add('is-sunday');
    }

    if(index===6){
      label.classList.add('is-saturday');
    }

    label.textContent=labelText;
    weekdays.appendChild(label);
  });

  header.appendChild(prevButton);
  header.appendChild(monthTitle);
  header.appendChild(nextButton);

  calendar.appendChild(header);
  calendar.appendChild(weekdays);
  calendar.appendChild(days);
  calendar.appendChild(legend);

  target.appendChild(calendar);

  function renderCalendar(){
    var monthData=getMonthData(currentMonth);
    var year=monthData.year;
    var month=monthData.month;
    var firstDay=new Date(year,month,1).getDay();
    var lastDate=new Date(year,month+1,0).getDate();

    monthTitle.textContent=
      year+'年'+
      (month+1)+'月';

    prevButton.disabled=currentMonth<=startMonth;
    nextButton.disabled=currentMonth>=endMonth;

    days.textContent='';
    legend.textContent='';

    for(
      var blankIndex=0;
      blankIndex<firstDay;
      blankIndex++
    ){
      var blank=document.createElement('div');

      blank.className=
        'hex-calendar-day is-empty';

      days.appendChild(blank);
    }

    for(var date=1;date<=lastDate;date++){
      var dateObject=new Date(year,month,date);
      var dayOfWeek=dateObject.getDay();
      var dateKey=formatDateKey(year,month,date);
      var range=getClosedRange(dateKey);
      var event=getEvent(dateKey);
      var closed=isClosedDate(dateKey);
      var day=document.createElement('div');
      var number=document.createElement('span');

      day.className='hex-calendar-day';
      number.className='hex-calendar-number';
      number.textContent=date;

      if(dayOfWeek===0){
        day.classList.add('is-sunday');
      }

      if(dayOfWeek===6){
        day.classList.add('is-saturday');
      }

      /*
       * 表示優先順位
       * イベント → 大型連休 → 定休日
       */
      if(event){
        number.classList.add('is-event');
        number.title=event.label;
      }else if(range){
        number.classList.add('is-long-holiday');
        number.title=range.label;
      }else if(closed){
        number.classList.add('is-closed');
        number.title='定休日';
      }

      day.appendChild(number);
      days.appendChild(day);
    }

    legend.appendChild(
      createLegendItem(
        'is-closed',
        '定休日'
      )
    );

    config.closedRanges.forEach(function(range){
      if(!isRangeInMonth(range,year,month))return;

      legend.appendChild(
        createLegendItem(
          'is-long-holiday',
          range.label+
          '（'+
          formatRange(range)+
          '）'
        )
      );
    });

    config.events.forEach(function(event){
      if(!isEventInMonth(event,year,month))return;

      legend.appendChild(
        createLegendItem(
          'is-event',
          event.label+
          '（'+
          formatShortDate(event.date)+
          '）'
        )
      );
    });
  }

  prevButton.addEventListener('click',function(){
    if(currentMonth<=startMonth)return;

    currentMonth--;
    renderCalendar();
  });

  nextButton.addEventListener('click',function(){
    if(currentMonth>=endMonth)return;

    currentMonth++;
    renderCalendar();
  });

  renderCalendar();
});

/* =======================================
   Lenis＋GSAP ScrollTrigger 共通モーション
======================================= */
(function(){
  'use strict';

  if(window.hexMotionBootstrapInitialized){
    return;
  }

  window.hexMotionBootstrapInitialized=true;

  /*
   * CDNはメジャーバージョンを固定する。
   * 同じライブラリがすでに読み込まれている場合は再読込みしない。
   */
  var GSAP_URL=
    'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js';
  var SCROLL_TRIGGER_URL=
    'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js';
  var LENIS_URL=
    'https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.min.js';
  /* 創業セクションの紙吹雪。再開する場合はtrueに変更する。 */
  var FOUNDED_CONFETTI_ENABLED=false;
  var CONFETTI_URL=
    'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js';

  var root=document.documentElement;
  var refreshTimer=null;
  var preparationCover=null;
  var preparationStyle=null;
  var preparationSafetyTimer=null;

  /* DOM変更がこの時間止まったらHTML完成とみなす */
  var DOM_SETTLE_DELAY=500;
  /* 動的処理が続いても白画面を長時間残さない上限 */
  var DOM_SETTLE_MAX=3000;

  function startMotionPreparation(){
    if(preparationCover){
      return;
    }

    root.classList.add('hex-motion-preparing');

    if(!document.getElementById('hex-motion-preparation-style')){
      preparationStyle=document.createElement('style');
      preparationStyle.id='hex-motion-preparation-style';
      preparationStyle.textContent=
        '#hex-motion-preparation-cover{'+
          'position:fixed;'+
          'z-index:2147482000;'+
          'top:var(--header_height,80px);'+
          'right:0;bottom:0;left:0;'+
          'background:#fff;'+
          'opacity:1;'+
          'pointer-events:auto;'+
          'transition:opacity .24s ease;'+
        '}'+
        '#hex-motion-preparation-cover.is-ready{'+
          'opacity:0;pointer-events:none;'+
        '}'+
        'html.hex-opening-lock.hex-opening-ready #hex-motion-preparation-cover,'+
        'html.hex-hero-first-frame-ready #hex-motion-preparation-cover{'+
          'display:none;'+
        '}'+
        '@media screen and (max-width:768px){'+
          '#hex-motion-preparation-cover{'+
            'top:var(--header_height_smartphone,80px);'+
          '}'+
        '}';
      document.head.appendChild(preparationStyle);
    }

    preparationCover=document.createElement('div');
    preparationCover.id='hex-motion-preparation-cover';
    preparationCover.setAttribute('aria-hidden','true');
    document.body.appendChild(preparationCover);

    /* CDN障害などが起きても白画面を残し続けない */
    preparationSafetyTimer=window.setTimeout(
      finishMotionPreparation,
      8000
    );
  }

  function finishMotionPreparation(){
    window.clearTimeout(preparationSafetyTimer);
    preparationSafetyTimer=null;
    root.classList.remove('hex-motion-preparing');

    if(!preparationCover){
      return;
    }

    preparationCover.classList.add('is-ready');

    window.setTimeout(function(){
      if(preparationCover&&preparationCover.parentNode){
        preparationCover.parentNode.removeChild(preparationCover);
      }
      preparationCover=null;
    },280);
  }

  function waitForDomCompletion(callback){
    var observer;
    var quietTimer=null;
    var maxTimer=null;
    var completed=false;

    function complete(){
      if(completed){
        return;
      }

      completed=true;
      window.clearTimeout(quietTimer);
      window.clearTimeout(maxTimer);

      if(observer){
        observer.disconnect();
      }

      callback();
    }

    function restartQuietTimer(){
      window.clearTimeout(quietTimer);
      quietTimer=window.setTimeout(
        complete,
        DOM_SETTLE_DELAY
      );
    }

    if(!window.MutationObserver||!document.body){
      window.setTimeout(complete,0);
      return;
    }

    /* 初期構築中だけ監視し、収集開始前に必ず解除する */
    observer=new MutationObserver(function(records){
      var structureChanged=records.some(function(record){
        return record.addedNodes.length||
          record.removedNodes.length;
      });

      if(structureChanged){
        restartQuietTimer();
      }
    });

    observer.observe(document.body,{
      childList:true,
      subtree:true
    });

    restartQuietTimer();
    maxTimer=window.setTimeout(complete,DOM_SETTLE_MAX);
  }

  function loadLibrary(url,isReady,callback){
    var script;
    var existing;

    if(isReady()){
      callback();
      return;
    }

    existing=document.querySelector(
      'script[data-hex-library="'+url+'"]'
    );

    if(existing){
      existing.addEventListener('load',callback,{once:true});
      existing.addEventListener('error',handleLoadError,{once:true});
      return;
    }

    script=document.createElement('script');
    script.src=url;
    script.async=true;
    script.dataset.hexLibrary=url;
    script.addEventListener('load',callback,{once:true});
    script.addEventListener('error',handleLoadError,{once:true});
    document.head.appendChild(script);
  }

  function handleLoadError(){
    root.classList.add('hex-motion-load-error');
    finishMotionPreparation();
  }

  function isReducedMotion(){
    return(
      window.matchMedia&&
      window.matchMedia(
        '(prefers-reduced-motion:reduce)'
      ).matches
    );
  }

  function shouldUseLenis(){
    var desktopWidth=window.matchMedia(
      '(min-width:769px)'
    ).matches;
    var touchDevice=
      window.matchMedia('(pointer:coarse)').matches&&
      window.matchMedia('(hover:none)').matches;

    /* 横向きスマホでもLenisを有効にしない */
    return desktopWidth&&!touchDevice;
  }

  function isPreventTarget(target,event){
    if(!target||target.nodeType!==1||!target.closest)return false;
    if(hexIsDesktopHeroHeaderTarget(target))return true;
    if(target.closest(
      '.hex-calendar-modal-dialog,'+
      '#gc_auto_frame_lp_form_dialog,'+
      '[data-lenis-prevent]'
    ))return true;
    if(!target.closest('.hex-anchor-nav-list'))return false;
    /* ナビ上の縦ホイールもページのLenisへ渡す。横操作だけナビ内へ残す。 */
    return !event||event.type!=='wheel'||event.shiftKey||
      Math.abs(event.deltaX||0)>Math.abs(event.deltaY||0);
  }

  function createCatchSubtitlePop(subtitle,onStart,onComplete){
    if(!subtitle)return null;
    var gsap=window.gsap;
    subtitle.classList.add('has-hex-sub-pop');
    function reset(){
      gsap.killTweensOf(subtitle);
      gsap.set(subtitle,isReducedMotion()
        ?{clearProps:'opacity,visibility,transform'}
        :{autoAlpha:0,y:0,scale:.8});
    }
    return{
      reset:reset,
      play:function(delay){
        gsap.to(subtitle,{
          autoAlpha:1,y:0,scale:1,delay:delay,duration:.4,
          ease:'back.out(1.7)',overwrite:'auto',onStart:onStart,onComplete:onComplete
        });
      }
    };
  }

  function applyTitleLetterArc(title,letters,strength=1){
    title.classList.add('hex-title-arc');
    letters.forEach(function(letter,index){
      var position=letters.length>1?index*2/(letters.length-1)-1:0;
      letter.style.setProperty('--hex-title-arc-offset',(-.17*strength*(1-position*position))+'em');
      letter.style.setProperty('--hex-title-arc-angle',(10*strength*position)+'deg');
    });
  }

  function topTitleSubtitleDelay(letterCount){
    return (.5+(letterCount-1)*(.07*5/6))/2;
  }

  window.hexPlayCalendarTitle=function(wrap){
    var letters=Array.from(wrap.children);
    applyTitleLetterArc(wrap,letters);
    var gsap=window.gsap;
    if(!gsap)return;
    var chars=letters.filter(function(letter){return letter.textContent.trim()!=='';});
    var subtitle=wrap.parentElement.querySelector('.hex-top-title-sub');
    gsap.killTweensOf(chars);
    var subtitlePop=createCatchSubtitlePop(subtitle);
    if(subtitlePop)subtitlePop.reset();
    if(isReducedMotion()){
      gsap.set(chars,{clearProps:'transform'});
      return;
    }
    gsap.set(chars,{scale:0,transformOrigin:'50% 50%'});
    playTitleLetterPop(chars);
    if(subtitlePop)subtitlePop.play(topTitleSubtitleDelay(letters.length));
  };
  function playTitleLetterPop(chars,stagger=.1,onComplete){
    var gsap=window.gsap;
    return gsap.to(chars,{
      keyframes:[
        {scale:1.25,duration:.14,ease:'power1.inOut'},
        {scale:1,duration:.16,ease:'power1.inOut'}
      ],
      stagger:stagger,
      onComplete:function(){
        gsap.set(chars,{clearProps:'transform'});
        if(onComplete)onComplete();
      }
    });
  }

  /* ヒーロー・開幕・WELCOMEキャッチの文字分割と再生 */
  function createCatchRoll(main,isWelcome){
    var gsap=window.gsap;
    var textValue;
    var spBreakIndex=-1;
    var spUppercaseIndex=-1;
    var chars=[];
    var tween=null;
    var titleOnly=false;
    var subtitle=main&&main.parentElement
      ?main.parentElement.querySelector('.hex-opening-sub,.hex-opening-slide-subtitle')
      :null;

    if(!main||main.dataset.hexCatchRollReady==='1'){
      return null;
    }

    textValue=(main.textContent||'').trim();

    if(!textValue){
      return null;
    }

    var isHero=!!main.closest('.hex-hero-catch');
    var isOpening=!!main.closest('.hex-opening-intro-stage,.hex-opening-message-stage,.hex-opening-slide');
    var useLetterPop=isHero||isWelcome||isOpening;
    if((isHero||main.closest('.hex-opening-intro-stage.is-hero-scene'))&&
      textValue==='Build Your Everyday.'){
      spBreakIndex='Build Your'.length;
    }else if(main.closest('.hex-welcome-wrap')&&
      /^With your dreams\.$/i.test(textValue)){
      spBreakIndex='With your'.length;
      spUppercaseIndex=spBreakIndex+1;
    }else if(main.closest('.hex-opening-intro-stage')&&/^What Shall We Draw\?$/i.test(textValue)){
      spBreakIndex='What Shall'.length;
    }else if(main.closest('.hex-opening-message-stage')&&/^Draw Your Everyday With$/i.test(textValue)){
      spBreakIndex='Draw Your'.length;
    }

    main.textContent='';
    main.dataset.hexCatchRollReady='1';
    main.classList.add('has-hex-catch-roll');
    if(spBreakIndex!==-1){main.classList.add('hex-sp-two-line-catch');}
    var subtitlePop=createCatchSubtitlePop(subtitle,isWelcome?function(){
      main.dispatchEvent(new Event('hex:welcome-subtitle-start',{bubbles:true}));
    }:isHero?function(){
      if(!titleOnly)main.dispatchEvent(new Event('hex:hero-subtitle-start',{bubbles:true}));
    }:null,isHero?function(){
      if(!titleOnly)main.dispatchEvent(new Event('hex:hero-subtitle-complete',{bubbles:true}));
    }:null);

    Array.from(textValue).forEach(function(character,index){
      var span=document.createElement('span');

      span.className='hex-catch-roll-char';
      if(index===spBreakIndex){
        span.classList.add('hex-catch-roll-mobile-break');
      }
      if(index===spUppercaseIndex){
        span.classList.add('hex-catch-roll-mobile-capitalize');
      }
      hexSetCatchRollCharacter(span,character);
      main.appendChild(span);
      chars.push(span);
    });

    if(isHero||main.closest('.hex-opening-intro-stage.is-hero-scene'))applyTitleLetterArc(main,chars,2);
    if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(main);

    function reset(silent){
      if(tween){
        tween.kill();
        tween=null;
      }
      if(isHero&&!silent)main.dispatchEvent(new Event('hex:hero-subtitle-reset',{bubbles:true}));
      if(isWelcome)main.classList.remove('is-welcome-title-playing');

      if(isWelcome&&(window.innerWidth<=768||isReducedMotion())){
        clearMotion(chars);
        if(subtitle){
          gsap.killTweensOf(subtitle);
          clearMotion(subtitle);
        }
        return;
      }

      gsap.set(chars,useLetterPop?{scale:0,transformOrigin:'50% 50%'}:{
        autoAlpha:0,
        yPercent:100,
        rotation:45,
        transformOrigin:'50% 100%'
      });
      if(subtitlePop)subtitlePop.reset();
    }

    function clearMotion(target){
      gsap.set(target,{clearProps:'transform,opacity,visibility,willChange'});
    }

    function play(onlyTitle){
      if(isWelcome&&(window.innerWidth<=768||isReducedMotion()))return;
      if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(main);
      titleOnly=isHero&&onlyTitle===true;
      reset(titleOnly);
      if(isHero&&!titleOnly)main.dispatchEvent(new Event('hex:hero-title-start',{bubbles:true}));
      var subtitleDelay=(.5+(chars.length-1)*(.07*5/6))/2;
      if(useLetterPop){
        var letters=chars.filter(function(char){return char.textContent.trim()!=='';});
        /* 全タイトルの文字ポップは0.1秒間隔に統一する。 */
        var stagger=.1;
        if(isWelcome)main.classList.add('is-welcome-title-playing');
        tween=playTitleLetterPop(letters,stagger,function(){
          tween=null;
          if(isHero&&!titleOnly&&!subtitlePop){
            main.dispatchEvent(new Event('hex:hero-subtitle-start',{bubbles:true}));
            main.dispatchEvent(new Event('hex:hero-subtitle-complete',{bubbles:true}));
          }
          if(isWelcome){
            main.classList.remove('is-welcome-title-playing');
            main.dispatchEvent(new Event('hex:welcome-title-complete',{bubbles:true}));
          }
        });
        if(subtitlePop)subtitlePop.play(subtitleDelay);
        return;
      }

      tween=gsap.to(chars,{
        autoAlpha:1,
        yPercent:0,
        rotation:0,
        duration:.5,
        stagger:(.07*5/6),
        ease:'power3.out',
        overwrite:'auto',
        onStart:function(){
          if(subtitlePop)subtitlePop.play(subtitleDelay);
        },
        onComplete:function(){
          tween=null;
          clearMotion(chars);
        }
      });
    }

    if(!isWelcome&&isReducedMotion()){
      gsap.set(chars,{
        autoAlpha:1,
        yPercent:0,
        rotation:0
      });
      if(subtitlePop)subtitlePop.reset();
    }else{
      reset(isHero&&!!main.closest('.hex-hero-wrap.is-returned-complete'));
    }

    return{
      play:play,
      reset:reset
    };
  }

  var heroCatchRollPrepared=false;
  function setupHeroCatchRoll(){
    if(heroCatchRollPrepared){return true;}
    if(!window.gsap){return false;}
    var heroCatch=document.querySelector('.hex-hero-catch');
    var heroMain=heroCatch&&heroCatch.querySelector('.hex-handoff-copy .hex-opening-main');
    var heroRoll=createCatchRoll(heroMain);
    heroCatchRollPrepared=true;
    if(isReducedMotion()){return true;}
    if(heroCatch&&heroRoll){
      var heroPlayed=false;

      function syncHeroCatch(){
        if(
          !heroPlayed&&
          heroCatch.classList.contains('is-catch-visible')
        ){
          heroPlayed=true;
          heroRoll.play(heroCatch.classList.contains('is-return-title-visible'));
        }
      }

      new MutationObserver(syncHeroCatch).observe(
        heroCatch,
        {
          attributes:true,
          attributeFilter:['class']
        }
      );

      ['hex:top-returned','hex:hero-intro-reset','hex:hero-return-complete'].forEach(function(name){
        document.addEventListener(name,function(event){
          if(event.type==='hex:top-returned'&&
            heroCatch.closest('.hex-hero-wrap.is-returned-complete'))return;
          heroPlayed=false;
          heroRoll.reset(event.type==='hex:hero-return-complete');
        });
      });

      syncHeroCatch();
    }

    return true;
  }

  function initializeMotion(){
    var gsap=window.gsap;
    var ScrollTrigger=window.ScrollTrigger;
    var LenisConstructor=window.Lenis;
    var normalSp=window.innerWidth<=768;
    var useLenis=shouldUseLenis();
    var lenis=null;
    var initialViewport=null;
    function isInitiallyVisible(target){
      if(!initialViewport)return false;
      var rect=target.getBoundingClientRect();
      var scrollTop=window.scrollY;
      return rect.width>0&&rect.height>0&&rect.right>0&&
        rect.left<document.documentElement.clientWidth&&
        rect.bottom+scrollTop>initialViewport.top&&
        rect.top+scrollTop<initialViewport.bottom;
    }
    var autoRevealRootSelector=[
      /* トップページ・共通スポット項目 */
      '.gc_auto_frame_spotitem_box',
      /* 下層ページ本文 */
      '.content_body',
      /* 下層の共通お問い合わせは本文の外に配置される場合もある。 */
      '.hex-contact-section',
      '.gc_auto_frame_spotitem_body:has(.hex-contact-section)',
      /* content_bodyを持たない下層ページの予備ルート */
      '[id^="gc_auto_body_"]:not(#gc_auto_body_home)',
      /* 通常フッター */
      '.gc_auto_frame_footer'
    ].join(',');
    var manualMotionSelector=
      '.hex-motion-up,'+
      '.hex-motion-left,'+
      '.hex-motion-right,'+
      '.hex-motion-scale,'+
      '.hex-motion-fade,'+
      '.hex-motion-stagger,'+
      '.hex-motion-image,'+
      '.hex-motion-parallax';
    var autoCmsItemSelector=[
      '.content',
      '.staff_content'
    ].join(',');
    var autoSpecificAtomicSelector=[
      '[data-motion-item]',
      '#gc_auto_frame_home_4 .hex-center',
      '.hex-card',
      '.hex-banner',
      '.hex-image-grid-item',
      '.hex-staff-card',
      '.qanda_content',
      '.kb_qanda_content',
      /* お知らせ・ブログ等の一覧は各記事行を1単位にする */
      '.gc_auto_frame_post_index_box_contents_cell_list',
      '.gc_auto_frame_post_index_home_box_contents_cell_list',
      /* トップのお知らせ切替タブ */
      '.hex-home-news-tabs',
      /* 一覧下のページ送りは記事とは別の1単位 */
      '.bg_page_button',
      '.hex-form-row',
      '.hex-gallery',
      /* お問い合わせはラベル・電話番号・受付時間を別々の1単位にする */
      '.hex-contact-phone > .hex-contact-text',
      '.hex-contact-phone > .hex-contact-tel',
      '.hex-contact-phone > .hex-contact-hours',
      '.footer-area',
      '.footer_logo > picture',
      '.footer_text > .footer-company-name',
      '.footer_text > div:not(.footer-company-name)',
      '.footer_copyright',
      '.hex-footer-sns',
      '.swiper',
      '.swiper-container'
    ].join(',');
    var autoAtomicSelector=
      autoCmsItemSelector+','+
      autoSpecificAtomicSelector;
    var autoSemanticSelector=[
      'h1','h2','h3','h4','h5','h6',
      'p','blockquote','figure','picture','img',
      'li','dt','dd','table','video','iframe','lite-youtube',
      '.hex-button-wrap',
      '.hex-link-wrap',
      '.hex-link',
      'a[href]'
    ].join(',');
    var characterCopySourceSelector='.hex-supervisor-wrap,.hex-block-wrap,.hex-sakan-wrap,'+
      '.hex-pruning-wrap,.hex-aluminum-wrap,.hex-family-wrap';
    var autoRevealExcludeSelector=[
      '#gc_auto_frame_home_0',
      '#gc_auto_frame_home_1',
      '#gc_auto_frame_home_2',
      '#gc_auto_frame_home_18',
      'header',
      '#header',
      '.gc_auto_frame_header',
      '[id^="gc_auto_frame_header"]',
      '.headermenu_type8',
      '.bg_headermenu',
      '.bg_pc_menu',
      '.pc_menu',
      '.headermenu_logo',
      '#gc_auto_frame_header_object_smartphone_hum_pupup',
      '.hex-header-info',
      '.hex-header-tel',
      '.hex-header-tel-link',
      '.hex-header-sns',
      '.gc_auto_frame_fixedfooter',
      '[class*="fixedfooter"]',
      /* 下層ページのタイトル・パンくず・導入・アンカーナビ */
      '.pagetitle_type',
      '.hex-opening',
      '.hex-hero-wrap',
      characterCopySourceSelector,
      /* WELCOMEの丸画像・コピーは既存の受け渡し演出を優先 */
      '.hex-welcome-wrap .hex-opening-copy-source',
      '.hex-welcome-wrap .hex-handoff-copy',
      '.hex-welcome-wrap .welcome_contents',
      /* 創業の見出しとカウンターは専用の一回限りの演出 */
      '#gc_auto_frame_home_4 .hex-center-title',
      '#gc_auto_frame_home_4 .hex-company-card',
      '.hex-anchor-source',
      '.hex-home-anchor-source',
      '.hex-anchor-nav',
      '.hex-anchor-nav-placeholder',
      '.hex-calendar-modal-dialog',
      '#gc_auto_frame_lp_form_dialog',
      '#gc_auto_frame_lp_form_body',
      '.hex-staff-source-stage',
      '.hex-section-smalltitle',
      '.hex-motion-auto-off',
      '[data-hex-motion-auto="off"]',
      '[data-hex-scroll-body]'
    ].join(',');

    if(
      !gsap||
      (!normalSp&&!ScrollTrigger)||
      (useLenis&&!LenisConstructor)||
      window.hexMotion
    ){
      finishMotionPreparation();
      return;
    }

    if(!normalSp){
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({autoRefreshEvents:hexHomeIntroPending()?'none':'visibilitychange,DOMContentLoaded,load'});
      hexDeferHomeContent('scroll-trigger-auto-refresh',function(){
        ScrollTrigger.config({autoRefreshEvents:'visibilitychange,DOMContentLoaded,load'});
      });
    }
    window.addEventListener('hex:viewport-resize',function(){scheduleRefresh();},{passive:true});

    /*
     * PCだけLenisを初期化する。
     * SPはブラウザ標準のタッチスクロールをそのまま使用する。
     */
    if(useLenis){
      lenis=new LenisConstructor({
        autoRaf:false,
        lerp:.105,
        smoothWheel:true,
        syncTouch:false,
        wheelMultiplier:.92,
        touchMultiplier:1,
        anchors:false,
        respectReducedMotion:true,

        /* PCは開幕から通常コンテンツまで同じLenisで処理する。 */
        virtualScroll:function(data){
          var event=data&&data.event;

          if(root.classList.contains('hex-welcome-reverse-snap')){return false;}

          if(root.classList.contains('hex-hero-manual-lock')){
            if(
              window.hexHero&&
              typeof window.hexHero.handleWheel==='function'&&
              event
            ){
              window.hexHero.handleWheel(event);
            }
            return false;
          }

          return !isPreventTarget(
            event&&event.target,event
          );
        }
      });

      lenis.on('scroll',ScrollTrigger.update);

      gsap.ticker.add(function(time){
        if(hexHomeIntroPending())return;
        lenis.raf(time*1000);
      });
      gsap.ticker.lagSmoothing(0);
    }else{
      /* 再読込み等で残ったLenisの停止状態もSPでは解除する */
      [
        'lenis',
        'lenis-smooth',
        'lenis-scrolling',
        'lenis-stopped'
      ].forEach(function(className){
        root.classList.remove(className);
      });
    }

    function scheduleRefresh(delay){
      if(hexDeferHomeContent('motion-layout',function(){scheduleRefresh(0);}))return;
      if(normalSp)return;
      window.clearTimeout(refreshTimer);

      refreshTimer=window.setTimeout(function(){
        if(hexDeferHomeContent('motion-layout',function(){scheduleRefresh(0);}))return;
        // タッチ前に予約された寸法再計測も、安定後の共通通知まで待つ。
        if(window.hexViewportIsHeld&&window.hexViewportIsHeld())return;
        if(lenis){
          lenis.resize();
        }
        ScrollTrigger.refresh();
      },typeof delay==='number'?delay:120);
    }

    function clearMotionProperties(target){
      gsap.set(target,{
        clearProps:
          'opacity,visibility,transform,filter,willChange'
      });
    }

    function getRevealConfig(target){
      var mobile=window.innerWidth<=768;
      var from={
        autoAlpha:0
      };

      if(target.classList.contains('hex-motion-left')){
        from.x=mobile?-28:-52;
      }else if(target.classList.contains('hex-motion-right')){
        from.x=mobile?28:52;
      }else if(target.classList.contains('hex-motion-scale')){
        from.scale=mobile?.97:.94;
      }else if(!target.classList.contains('hex-motion-fade')){
        from.y=mobile?28:48;
      }

      return from;
    }

    function setupRevealTarget(target){
      var delay=parseFloat(
        target.getAttribute('data-motion-delay')||'0'
      );
      var duration=parseFloat(
        target.getAttribute('data-motion-duration')||
        (window.innerWidth<=768?'.72':'.9')
      );

      target.dataset.hexMotionInitialized='1';

      gsap.fromTo(
        target,
        getRevealConfig(target),
        {
          autoAlpha:1,
          x:0,
          y:0,
          scale:1,
          duration:duration,
          delay:delay,
          ease:'power3.out',
          overwrite:'auto',
          onComplete:function(){
            clearMotionProperties(target);
          },
          scrollTrigger:{
            trigger:target,
            start:window.innerWidth<=768?'top 90%':'top 84%',
            once:true
          }
        }
      );
    }

    /*
     * サイト全体の標準モーション。
     * PCは縮小状態から少し弾ませて表示する。個別モーションは維持する。
     */
    function setupAutoRevealTargets(targets){
      var mobile=window.innerWidth<=768;

      if(!targets.length){
        return;
      }

      targets.forEach(function(target){
        target.dataset.hexMotionInitialized='1';
        target.dataset.hexAutoMotion='1';
      });

      gsap.set(targets,mobile?{autoAlpha:0}:{autoAlpha:0,scale:.8});

      /* 同時に画面へ入った要素だけをDOM順に短くずらす */
      ScrollTrigger.batch(targets,{
        start:mobile?'top 96%':'top 70%',
        once:true,
        interval:.1,
        batchMax:12,
        onEnter:function(batch){
          gsap.to(batch,{
            autoAlpha:1,
            scale:1,
            duration:mobile?1.05:.4,
            stagger:mobile?.07:.09,
            ease:mobile?'power1.out':'back.out(1.7)',
            overwrite:'auto',
            onComplete:function(){
              clearMotionProperties(batch);
            }
          });
        }
      });
    }

    /* フッターは項目の順番が目で分かる専用テンポにする */
    function setupFooterRevealTargets(targets){
      var mobile=window.innerWidth<=768;

      if(!targets.length){
        return;
      }

      targets.forEach(function(target){
        target.dataset.hexMotionInitialized='1';
        target.dataset.hexAutoMotion='1';
        target.dataset.hexFooterMotion='1';
      });

      gsap.set(targets,mobile?{autoAlpha:0}:{autoAlpha:0,scale:.8});

      /*
       * 画面に入った項目だけをまとめ、通常コンテンツより
       * 明確な間隔でDOM順に表示する。
       */
      ScrollTrigger.batch(targets,{
        start:mobile?'top 96%':'top 70%',
        once:true,
        interval:.12,
        batchMax:20,
        onEnter:function(batch){
          gsap.to(batch,{
            autoAlpha:1,
            scale:1,
            duration:mobile?.9:.4,
            stagger:mobile?.18:.28,
            ease:mobile?'power1.out':'back.out(1.7)',
            overwrite:'auto',
            onComplete:function(){
              clearMotionProperties(batch);
            }
          });
        }
      });
    }

    /* お問い合わせは内容の読み順を崩さず、1項目ずつ表示する */
    function setupContactRevealTargets(targets){
      var mobile=window.innerWidth<=768;

      if(!targets.length){
        return;
      }

      targets.forEach(function(target){
        target.dataset.hexMotionInitialized='1';
        target.dataset.hexAutoMotion='1';
        target.dataset.hexContactMotion='1';
      });

      gsap.set(targets,mobile?{autoAlpha:0}:{autoAlpha:0,scale:.8});

      ScrollTrigger.batch(targets,{
        start:mobile?'top 96%':'top 70%',
        once:true,
        interval:.12,
        batchMax:10,
        onEnter:function(batch){
          gsap.to(batch,{
            autoAlpha:1,
            scale:1,
            duration:mobile?.95:.4,
            stagger:mobile?.13:.18,
            ease:mobile?'power1.out':'back.out(1.7)',
            overwrite:'auto',
            onComplete:function(){
              clearMotionProperties(batch);
            }
          });
        }
      });
    }

    function isContactButtonTarget(target){
      return !!(target.matches('.hex-button-wrap')&&
        target.querySelector('.hex-btn-main')&&
        target.closest('.hex-contact-section,.gc_auto_frame_spotitem_body:has(.hex-contact-section)'));
    }

    function isContactRevealTarget(target){
      /* フォームボタンはサイト共通のポップへ登録する。 */
      if(isContactButtonTarget(target))return false;
      var contactBody=target.closest(
        '.gc_auto_frame_spotitem_body'
      );

      if(!contactBody||!contactBody.querySelector('.hex-contact-section')){
        return false;
      }

      if(target.matches(
        '.hex-contact-section .hex-top-title,'+
        '.hex-contact-phone > .hex-contact-text,'+
        '.hex-contact-phone > .hex-contact-tel,'+
        '.hex-contact-phone > .hex-contact-hours,'+
        '.hex-contact-faq-link'
      )){
        return true;
      }

      /* 電話ブロック直前の案内文 */
      if(
        target.matches('h4')&&
        target.parentElement&&
        target.parentElement.querySelector(':scope > .hex-contact-phone')
      ){
        return true;
      }

      /* お問い合わせフォームへのメインボタン */
      return !!(
        target.matches('.hex-button-wrap')&&
        target.querySelector('.hex-btn-main')
      );
    }

    function canUseAutoRevealRoot(target){
      if(
        !target||
        target.hidden||
        target.getAttribute('aria-hidden')==='true'||
        target.closest(autoRevealExcludeSelector)
      ){
        return false;
      }

      return true;
    }

    function canUseAutoRevealItem(target){
      var computedStyle;

      if(
        !target||
        target.hidden||
        target.closest('[hidden]')||
        target.getAttribute('aria-hidden')==='true'||
        target.matches('.hex-card *')||
        target.closest(manualMotionSelector)||
        target.closest(autoRevealExcludeSelector)||
        isExcludedFromAutoPop(target)||
        target.dataset.hexMotionInitialized
      ){
        return false;
      }

      /* アコーディオン内部は開いた瞬間に専用で再収集する */
      if(target.closest('.hex-action-grid:not(.is-open)')){
        return false;
      }

      /* 創業の親コンテナで見出しとカウンターをまとめて隠さない。 */
      if(
        target.closest('#gc_auto_frame_home_4')&&
        !target.matches('.hex-center')&&
        target.querySelector('.hex-center-title,.hex-company-card')
      ){
        return false;
      }

      /* 読込み処理中のスタッフ元データは対象に含めない */
      if(
        target.querySelector(
          '.hex-staff-source-stage'
        )
      ){
        return false;
      }

      /* 親がdisplay:noneのタブパネル等は表示されてから登録する */
      if(!target.getClientRects().length){
        return false;
      }

      computedStyle=window.getComputedStyle(target);
      if(
        computedStyle.display==='none'||
        computedStyle.visibility==='hidden'
      ){
        return false;
      }

      return true;
    }

    /* 背景の外枠や専用演出を持つ領域を、親ごと拡大・非表示にしない。 */
    function isExcludedFromAutoPop(target){
      if(target.closest('.hex-hero-clip-cards'))return true;
      var isCard=target.matches('.hex-card');
      var titleSelector='#gc_auto_body_home .hex-top-title,.has-hex-section-title-pop';
      if(target.querySelector('[data-hex-scroll-body],#gc_auto_frame_lp_form_body'))return true;
      if(!isCard&&target.querySelector('.hex-section-smalltitle'))return true;
      /* 問い合わせ外枠やフッターの除外を、内側のフォームボタンへ継承しない。 */
      if(isContactButtonTarget(target))return false;
      var excluded=[
        '#gc_auto_frame_home_3',
        '.hex-welcome-wrap',
        '#gc_auto_body_home .hex-center-title',
        'footer',
        '#footer',
        '.gc_auto_frame_footer',
        '#gc_auto_frame_home_17'
      ].join(',');
      if(target.closest(excluded)||target.querySelector(excluded))return true;
      if(target.closest(titleSelector)||(!isCard&&target.querySelector(titleSelector)))return true;

      /* 範囲背景内の本文は対象のまま、背景を含む外枠だけ除外する。 */
      if(target.matches('.hex-bg-range,.hex-home-bg-range,.hex-rise-runway,.hex-rise-sticky,.hex-home-overlap-front,.hex-overlap-round-front,.hex-overlap-shaped-front')||
        target.querySelector('.hex-bg-range,.hex-home-bg-range'))return true;
      if(target.closest('.hex-rise-veil,.hex-home-shape-fill,.hex-overlap-corner-fill'))return true;

      var news=target.closest(
        '#gc_auto_frame_home_9,#gc_auto_frame_home_10,#gc_auto_frame_home_11,.hex-home-news-section'
      );
      if(news&&!target.closest('.hex-news-button,.hex-home-news-button'))return true;
      if(target.querySelector('#gc_auto_frame_home_9,.hex-home-news-section'))return true;

      var contact=target.closest('.gc_auto_frame_spotitem_body:has(.hex-contact-section),.hex-contact-section');
      if(contact){
        var button=target.closest('.hex-button-wrap');
        return !button||!button.querySelector('.hex-btn-main');
      }
      return !!target.querySelector('.hex-contact-section');
    }

    function pushUniqueTarget(targets,target){
      if(targets.indexOf(target)===-1){
        targets.push(target);
      }
    }

    /* 除外された背景・親コンテナで、内側の本文の収集を止めない。 */
    function autoRevealParentOwnsMotion(parent,contentRoot){
      return !!(parent&&contentRoot.contains(parent)&&(
        parent.dataset.hexAutoMotion==='1'||canUseAutoRevealItem(parent)
      ));
    }

    function collectAutoRevealTargets(scope){
      var area=scope&&scope.querySelectorAll
        ?scope
        :document;
      var roots=Array.prototype.slice.call(
        area.querySelectorAll(autoRevealRootSelector+
          (normalSp?'':',.hex-bg-range,.hex-rise-sticky'))
      );
      var targets=[];

      if(area!==document&&area.closest){
        var closestRoot=area.closest(autoRevealRootSelector);

        if(closestRoot&&roots.indexOf(closestRoot)===-1){
          roots.unshift(closestRoot);
        }
      }

      roots.filter(canUseAutoRevealRoot).forEach(function(contentRoot){
        var rootTargets=[];
        var atomics=Array.prototype.slice.call(
          contentRoot.querySelectorAll(autoAtomicSelector)
        ).filter(function(target){
          if(!canUseAutoRevealItem(target)){
            return false;
          }

          /*
           * 汎用.contentの中に意味のある要素がある場合は、
           * .content全体ではなく中の細かい要素を優先する。
           */
          if(
            target.matches(autoCmsItemSelector)&&
            target.querySelector(
              autoSpecificAtomicSelector+','+
              autoSemanticSelector
            )
          ){
            return false;
          }

          /* カードなどが入れ子の場合は一番外側だけを採用 */
          var atomicParent=target.parentElement&&
            target.parentElement.closest(
              autoSpecificAtomicSelector
            );

          return !autoRevealParentOwnsMotion(atomicParent,contentRoot);
        });

        atomics.forEach(function(target){
          pushUniqueTarget(rootTargets,target);
        });

        Array.prototype.slice.call(
          contentRoot.querySelectorAll(autoSemanticSelector)
        ).forEach(function(target){
          var atomicParent;
          var semanticParent;

          if(!canUseAutoRevealItem(target)){
            return;
          }

          /* カード・ギャラリー等の中身は外枠と二重にしない */
          atomicParent=target.closest(
            autoSpecificAtomicSelector
          );
          if(atomicParent!==target&&autoRevealParentOwnsMotion(atomicParent,contentRoot)){
            return;
          }

          /* figure > picture > img、li > p等は親を1単位にする */
          semanticParent=target.parentElement&&
            target.parentElement.closest(autoSemanticSelector);
          if(
            autoRevealParentOwnsMotion(semanticParent,contentRoot)
          ){
            return;
          }

          pushUniqueTarget(rootTargets,target);
        });

        /* atomic・通常要素をHTML上の表示順へ並べ直す */
        rootTargets.sort(function(a,b){
          if(a===b){
            return 0;
          }

          return a.compareDocumentPosition(b)&4?-1:1;
        });

        /* 特殊な独自HTMLで判定できない場合だけ従来の外枠を使う */
        if(!rootTargets.length&&canUseAutoRevealItem(contentRoot)){
          rootTargets.push(contentRoot);
        }

        rootTargets.forEach(function(target){
          pushUniqueTarget(targets,target);
        });
      });

      return targets;
    }

    function setupStaggerTarget(group){
      var children=Array.prototype.slice.call(
        group.children
      );
      var interval=parseFloat(
        group.getAttribute('data-motion-stagger')||
        (window.innerWidth<=768?'.1':'.14')
      );

      group.dataset.hexMotionInitialized='1';

      if(!children.length){
        return;
      }

      gsap.fromTo(
        children,
        {
          autoAlpha:0,
          y:window.innerWidth<=768?24:42
        },
        {
          autoAlpha:1,
          y:0,
          duration:window.innerWidth<=768?.7:.85,
          stagger:interval,
          ease:'power3.out',
          overwrite:'auto',
          onComplete:function(){
            clearMotionProperties(children);
          },
          scrollTrigger:{
            trigger:group,
            start:window.innerWidth<=768?'top 90%':'top 84%',
            once:true
          }
        }
      );
    }

    function setupImageTarget(container){
      var image=container.matches('img')
        ?container
        :container.querySelector('img');

      container.dataset.hexMotionInitialized='1';

      if(!image){
        return;
      }

      gsap.fromTo(
        image,
        {
          scale:window.innerWidth<=768?1.045:1.075
        },
        {
          scale:1,
          duration:window.innerWidth<=768?1:1.25,
          ease:'power2.out',
          overwrite:'auto',
          onComplete:function(){
            clearMotionProperties(image);
          },
          scrollTrigger:{
            trigger:container,
            start:window.innerWidth<=768?'top 92%':'top 88%',
            once:true
          }
        }
      );
    }

    function setupParallaxTarget(target){
      target.dataset.hexMotionInitialized='1';

      /* SPは画面負荷と読みやすさを優先して停止する */
      if(window.innerWidth<=768){
        return;
      }

      gsap.fromTo(
        target,
        {yPercent:6},
        {
          yPercent:-6,
          ease:'none',
          scrollTrigger:{
            trigger:target,
            start:'top bottom',
            end:'bottom top',
            scrub:1.1
          }
        }
      );
    }

    /* トップページ共通見出しと創業見出しを収集する。 */
    function collectTopTitleRollTargets(scope){
      var area=scope&&scope.querySelectorAll
        ?scope
        :document;
      var selector=
        '.hex-top-title[data-en]'+
        ':not(.hex-audience-card-title)'+
        ':not([data-hex-title-roll-ready])';
      var targets=[];

      /* 下層の共通お問い合わせにもタイトル演出を登録する。 */
      if(!document.querySelector('.hex-hero-wrap')){
        selector='.hex-contact-section '+selector+
          ',.hex-founded-title:not([data-hex-title-roll-ready])';
      }else{
        selector+=',.hex-founded-title:not([data-hex-title-roll-ready])';
      }

      targets=Array.prototype.slice.call(
        area.querySelectorAll(selector)
      );

      if(area!==document&&area.matches&&area.matches(selector)){
        targets.unshift(area);
      }

      return targets.filter(function(target){
        if(target.classList.contains('hex-founded-title')){
          return !!(target.textContent||'').trim()&&!target.closest('.hex-opening');
        }
        return(
          !!(target.getAttribute('data-en')||'').trim()&&
          !target.closest(
            '.hex-opening,'+
            '.hex-hero-wrap,'+
            '.hex-welcome-wrap,'+
            '.hex-founded-stage,'+
            '.hex-calendar-section'
          )
        );
      });
    }

    function setupTopTitleRollTarget(target){
      if(!document.querySelector('.hex-hero-wrap')&&target.closest('.hex-contact-section')){
        setupSectionTitlePopTarget(target);
        return;
      }
      if(normalSp&&target.classList.contains('hex-founded-title'))return;
      if(target.dataset.hexTitleRollReady){return;}
      var isFoundedTitle=target.classList.contains('hex-founded-title');
      var english=(isFoundedTitle?target.textContent:(target.getAttribute('data-en')||'')).trim();
      var englishWrap=isFoundedTitle?target:document.createElement('span');
      var chars=[];

      target.dataset.hexTitleRollReady='1';
      target.dataset.hexMotionInitialized='1';
      target.classList.add('has-hex-title-roll');

      if(isFoundedTitle){
        target.textContent='';
        target.setAttribute('aria-label',english);
        var heading=target.closest('.hex-center-title');
        if(heading){heading.dataset.hexMotionInitialized='1';}
      }else{
        englishWrap.className='hex-top-title-en';
        englishWrap.setAttribute('aria-hidden','true');
      }

      Array.from(english).forEach(function(character){
        var span=document.createElement('span');

        span.className='hex-top-title-char';
        if(isFoundedTitle){span.setAttribute('aria-hidden','true');}
        span.textContent=character===' '?'\u00a0':character;
        englishWrap.appendChild(span);
        chars.push(span);
      });

      if(!isFoundedTitle){target.appendChild(englishWrap);}

      var subtitle=document.createElement('span');
      subtitle.className='hex-top-title-sub';
      if(!isFoundedTitle){
        Array.prototype.slice.call(target.childNodes).forEach(function(node){
          if(node.nodeType===3&&(node.textContent||'').trim()){
            subtitle.appendChild(node);
          }
        });
      }
      if(subtitle.childNodes.length){
        target.insertBefore(subtitle,target.firstChild);
      }else{
        subtitle=null;
      }

      if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(englishWrap);

      var card=target.closest('.hex-card');
      if(isInitiallyVisible(target)||(!isFoundedTitle&&card&&canUseAutoRevealItem(card))){
        if(!isFoundedTitle)applyTitleLetterArc(englishWrap,chars);
        return;
      }

      /* SPも幅合わせへ登録する。トップページ共通見出しの演出はPCのみ。 */
      if(normalSp)return;

      var play;
      if(isFoundedTitle){
        if(isReducedMotion())return;
        gsap.set(chars,{
          autoAlpha:0,
          yPercent:100,
          rotation:45,
          transformOrigin:'50% 100%'
        });
        var tween=gsap.to(chars,{
          paused:true,
          autoAlpha:1,
          yPercent:0,
          rotation:0,
          duration:.5,
          stagger:(.07*5/6),
          ease:'power3.out',
          overwrite:'auto'
        });
        play=function(){tween.restart();};
      }else{
        var playArc=prepareArchedTitlePop(englishWrap,chars);
        if(!playArc)return;
        if(subtitle)gsap.set(subtitle,{autoAlpha:0,y:0,scale:.8});
        play=function(){
          playArc();
          if(subtitle){
            gsap.to(subtitle,{
              autoAlpha:1,
              y:0,
              scale:1,
              delay:topTitleSubtitleDelay(chars.length),
              duration:.4,
              ease:'back.out(1.7)',
              overwrite:'auto',
              onComplete:function(){
                gsap.set(subtitle,{
                  clearProps:'transform,opacity,visibility,willChange'
                });
              }
            });
          }
        };
      }

      ScrollTrigger.create({
        trigger:target,
        /* 通常フェードと同じ進入位置から見出し演出を始める */
        start:window.innerWidth<=768?'top 96%':'top 95%',
        once:true,
        onEnter:play
      });
    }

    function prepareArchedTitlePop(englishWrap,letters){
      applyTitleLetterArc(englishWrap,letters);
      var chars=letters.filter(function(letter){
        return letter.textContent.trim()!=='';
      });
      if(isReducedMotion())return null;

      gsap.set(chars,{scale:0,transformOrigin:'50% 50%'});
      return function(){
        playTitleLetterPop(chars);
      };
    }

    function setupSectionTitlePopTarget(target){
      var english=(target.getAttribute('data-en')||'').trim().replace(/\s+/g,' ');
      if(!english||target.classList.contains('has-hex-section-title-pop'))return;

      var subtitle=document.createElement('span');
      subtitle.className='hex-top-title-sub';
      while(target.firstChild)subtitle.appendChild(target.firstChild);

      var englishWrap=document.createElement('span');
      englishWrap.className='hex-top-title-en';
      englishWrap.setAttribute('aria-hidden','true');
      var letters=Array.from(english,function(letter){
        var char=document.createElement('span');
        char.className='hex-top-title-char';
        char.textContent=letter===' '?'\u00a0':letter;
        englishWrap.appendChild(char);
        return char;
      });

      target.appendChild(subtitle);
      target.appendChild(englishWrap);
      target.classList.add('has-hex-section-title-pop');
      if(target.classList.contains('hex-top-title')){
        /* 元のdata-en疑似要素を隠し、動く英字との二重表示を防ぐ。 */
        target.classList.add('has-hex-title-roll');
        target.dataset.hexTitleRollReady='1';
      }
      target.dataset.hexMotionInitialized='1';
      if(window.hexRegisterMainTitle)window.hexRegisterMainTitle(englishWrap);
      var card=target.closest('.hex-card');
      if(isInitiallyVisible(target)||(card&&canUseAutoRevealItem(card))){
        applyTitleLetterArc(englishWrap,letters);
        return;
      }
      var playArc=prepareArchedTitlePop(englishWrap,letters);
      if(!playArc)return;

      var subtitlePop=createCatchSubtitlePop(subtitle);
      subtitlePop.reset();
      function play(){
        playArc();
        subtitlePop.play(.8);
      }

      if(window.IntersectionObserver){
        /* stickyの固定・解除後も、見出しの実表示位置で開始を判定する。 */
        var bottomMargin=normalSp?'-5%':(-Math.round(window.hexViewportHeight()*.05))+'px';
        var observer=new IntersectionObserver(function(entries){
          if(entries.some(function(entry){return entry.intersectionRatio>=.5;})){
            observer.disconnect();
            play();
          }
        },{rootMargin:'0px 0px '+bottomMargin+' 0px',threshold:.5});
        observer.observe(target);
      }else if(!normalSp){
        ScrollTrigger.create({trigger:target,start:'50% 95%',once:true,onEnter:play});
      }else{
        play();
      }
    }

    function setupFoundedMotion(){
      if(hexDeferHomeContent('founded-motion',setupFoundedMotion))return;
      var section=document.getElementById(HOME_SECTIONS.ABOUT);
      var title=section&&section.querySelector('.hex-center-title');
      var foundedArc=title&&title.querySelector('.hex-founded-arc');
      var foundedYear=title&&title.querySelector('.hex-founded-year');
      if(foundedYear){
        /* 日付の境界は日本時間。1972年10月1日からの満年数を表示する。 */
        var japanNow=new Date(Date.now()+9*60*60*1000);
        var years=japanNow.getUTCFullYear()-1972;
        if(japanNow.getUTCMonth()<9||
          (japanNow.getUTCMonth()===9&&japanNow.getUTCDate()<1)){
          years--;
        }
        foundedYear.textContent=String(Math.max(0,years));
      }
      if(normalSp){
        if(section){
          section.querySelectorAll('.hex-founded-marquee-copy,.hex-founded-marquee')
            .forEach(function(element){element.hidden=true;});
          section.querySelectorAll('.hex-company-card .hex-card').forEach(function(card){
            card.classList.add('is-card-visible','is-count-complete');
          });
        }
        return;
      }
      var cardWrap=section&&section.querySelector('.hex-company-card');
      var foundedMessage=section&&section.querySelector('.hex-founded-message');
      if(foundedMessage){
        /* 共通フェードから外し、周年見出しの後に表示する。 */
        foundedMessage.dataset.hexMotionInitialized='1';
        if(!isReducedMotion()){
          gsap.set(foundedMessage,{autoAlpha:0,y:16,scale:.9});
        }
      }
      var cards=cardWrap
        ?Array.prototype.slice.call(cardWrap.querySelectorAll('.hex-card'))
        :[];
      var chars=[];
      var mobile=window.innerWidth<=768;
      var titlePlayed=false;
      var foundedArcPlayed=false;
      var foundedMessagePlayed=false;
      var titleSequence=null;
      var cardsPlayed=false;
      var cardTimers=[];
      var numberStates=[];

      /* 旧・横スクロール見出しは廃止。残っている登録要素も非表示にする。 */
      if(section){
        section.querySelectorAll('.hex-founded-marquee-copy,.hex-founded-marquee')
          .forEach(function(element){element.hidden=true;});
      }

      /* 周年見出しに合わせて左右のCanvasから一度ずつ紙吹雪を放つ。 */
      if(FOUNDED_CONFETTI_ENABLED&&section&&title&&!isReducedMotion()){
        var confettiLayer=document.createElement('div');
        var leftCanvas=document.createElement('canvas');
        var rightCanvas=document.createElement('canvas');
        var confettiLeft=null;
        var confettiRight=null;
        var confettiLoading=false;
        var confettiArmed=false;
        var confettiLaunched=false;
        var confettiBurstId=0;
        var confettiOptions={
          angle:90,
          spread:100,
          particleCount:100,
          ticks:300,
          startVelocity:30,
          scalar:2,
          gravity:1,
          origin:{x:.5,y:.5}
        };

        confettiLayer.className='hex-founded-confetti';
        confettiLayer.setAttribute('aria-hidden','true');
        leftCanvas.className='hex-founded-confetti-canvas is-left';
        rightCanvas.className='hex-founded-confetti-canvas is-right';
        confettiLayer.appendChild(leftCanvas);
        confettiLayer.appendChild(rightCanvas);
        /* CMS内の背景レイヤーに覆われないようbody直下に描画する。 */
        document.body.appendChild(confettiLayer);

        var launchFoundedConfetti=function(){
          if(!confettiArmed||confettiLaunched||!window.confetti){return;}
          confettiLayer.classList.add('is-active');
          if(!confettiLeft){
            confettiLeft=window.confetti.create(leftCanvas,{
              resize:true,disableForReducedMotion:true
            });
            confettiRight=window.confetti.create(rightCanvas,{
              resize:true,disableForReducedMotion:true
            });
          }
          confettiLaunched=true;
          var burstId=++confettiBurstId;
          var titleRect=title.getBoundingClientRect();
          var originY=Math.min(.9,Math.max(.1,
            (titleRect.top+titleRect.height*.5)/
              Math.max(window.hexViewportHeight(),1)));
          /* 1600pxを基準に、紙のサイズ・枚数・飛距離を画面幅へ連動。 */
          var widthRatio=Math.max(.25,Math.min(1.3,
            document.documentElement.clientWidth/1600));
          var options=Object.assign({},confettiOptions,{
            scalar:confettiOptions.scalar*Math.max(.7,Math.sqrt(widthRatio)),
            particleCount:Math.round(confettiOptions.particleCount*
              Math.max(.4,widthRatio)),
            startVelocity:confettiOptions.startVelocity*Math.sqrt(widthRatio),
            origin:{x:.5,y:originY}
          });
          Promise.all([
            confettiLeft(options),
            confettiRight(options)
          ]).then(function(){
            if(burstId===confettiBurstId){
              confettiLayer.classList.remove('is-active');
            }
          });
        };
        var requestFoundedConfetti=function(){
          confettiArmed=true;
          if(window.confetti){
            launchFoundedConfetti();
            return;
          }
          if(confettiLoading){return;}
          confettiLoading=true;
          var script=document.createElement('script');
          script.src=CONFETTI_URL;
          script.async=true;
          script.onload=launchFoundedConfetti;
          script.onerror=function(){confettiLoading=false;};
          document.head.appendChild(script);
        };

        ScrollTrigger.create({
          trigger:title,
          start:'top 60%',
          onEnter:requestFoundedConfetti,
          onLeaveBack:function(){
            confettiArmed=false;
            confettiLaunched=false;
          },
          invalidateOnRefresh:true
        });
        document.addEventListener('hex:top-returned',function(){
          confettiArmed=false;
          confettiLaunched=false;
        });
      }

      if(title&&title.querySelector('.hex-founded-year,.hex-founded-text')){
        title.dataset.hexMotionInitialized='1';
        title.querySelectorAll('.hex-founded-year,.hex-founded-text')
          .forEach(function(part){
            var value=(part.textContent||'').trim();
            if(!value){return;}
            part.textContent='';
            part.setAttribute('aria-label',value);
            Array.from(value).forEach(function(character){
              var span=document.createElement('span');
              span.className='hex-founded-title-char';
              span.setAttribute('aria-hidden','true');
              span.textContent=character===' '?'\u00a0':character;
              part.appendChild(span);
              chars.push(span);
            });
          });

        if(chars.length&&!isReducedMotion()){
          if(foundedArc){
            gsap.set(foundedArc,{autoAlpha:0,y:16,scale:.9});
          }
          gsap.set(chars,{
            autoAlpha:0,
            yPercent:100,
            rotation:45,
            transformOrigin:'50% 100%'
          });
          /* 周年数字は、数字自体が画面下端に入ったら開始する。 */
          ScrollTrigger.create({
            trigger:foundedYear||title,
            start:window.innerWidth<=768?'top 96%':'top 95%',
            onEnter:function(){
              if(titlePlayed){return;}
              titlePlayed=true;
              titleSequence=gsap.timeline();
              titleSequence.to(chars,{
                autoAlpha:1,
                yPercent:0,
                rotation:0,
                duration:.5,
                stagger:(.07*5/6),
                ease:'power3.out',
                onComplete:function(){
                  gsap.set(chars,{
                    clearProps:'transform,opacity,visibility,willChange'
                  });
                }
              },0);
            }
          });
          if(foundedArc){
            ScrollTrigger.create({
              trigger:foundedArc,
              start:'top bottom',
              onEnter:function(){
                if(foundedArcPlayed){return;}
                foundedArcPlayed=true;
                gsap.to(foundedArc,{
                  autoAlpha:1,y:0,scale:1,duration:(.55*5/6),
                  ease:'back.out(2.3)',
                  onComplete:function(){
                    gsap.set(foundedArc,{
                      clearProps:'transform,opacity,visibility,willChange'
                    });
                  }
                });
              }
            });
          }
        }
      }

      /* 本文も周年数字とは独立し、自身が画面下端に入ったら開始する。 */
      if(foundedMessage&&!isReducedMotion()){
        ScrollTrigger.create({
          trigger:foundedMessage,
          start:window.innerWidth<=768?'top 96%':'top 95%',
          onEnter:function(){
            if(foundedMessagePlayed){return;}
            foundedMessagePlayed=true;
            gsap.to(foundedMessage,{
              autoAlpha:1,y:0,scale:1,duration:(.55*5/6),
              ease:'back.out(2.3)',
              onComplete:function(){
                gsap.set(foundedMessage,{
                  clearProps:'transform,opacity,visibility,willChange'
                });
              }
            });
          }
        });
      }

      document.addEventListener('hex:top-returned',function(){
        titlePlayed=false;
        foundedArcPlayed=false;
        foundedMessagePlayed=false;
        if(titleSequence){titleSequence.kill();titleSequence=null;}
        cardTimers.forEach(function(timer){window.clearTimeout(timer);});
        cardTimers=[];
        numberStates.forEach(function(state){gsap.killTweensOf(state);});
        numberStates=[];
        if(chars.length&&!isReducedMotion()){
          gsap.killTweensOf(chars);
          gsap.set(chars,{
            autoAlpha:0,yPercent:100,rotation:45,
            transformOrigin:'50% 100%'
          });
        }
        if(foundedArc&&!isReducedMotion()){
          gsap.killTweensOf(foundedArc);
          gsap.set(foundedArc,{autoAlpha:0,y:16,scale:.9});
        }
        if(foundedMessage&&!isReducedMotion()){
          gsap.killTweensOf(foundedMessage);
          gsap.set(foundedMessage,{autoAlpha:0,y:16,scale:.9});
        }
        if(cards.length&&!isReducedMotion()){
          cardsPlayed=false;
          gsap.killTweensOf(cards);
          gsap.set(cards,{autoAlpha:0,y:18});
          cards.forEach(function(card){
            var number=card.querySelector('.hex-number');
            card.classList.remove('is-card-visible','is-count-complete');
            if(number){
              gsap.killTweensOf(number);
              number.textContent='0';
              gsap.set(number,{color:'#265ab0'});
            }
          });
        }
      });

      if(!cards.length){return;}
      if(isReducedMotion()){
        cards.forEach(function(card){
          card.classList.add('is-card-visible','is-count-complete');
        });
        return;
      }

      gsap.set(cards,{autoAlpha:0,y:18});
      cards.forEach(function(card){
        var number=card.querySelector('.hex-number');
        if(number){
          number.dataset.hexCountTarget=String(
            parseInt(number.textContent,10)||0
          );
          number.textContent='0';
          gsap.set(number,{color:'#265ab0'});
        }
      });

      ScrollTrigger.create({
        trigger:cardWrap,
        start:mobile?'top 96%':'top 95%',
        onEnter:function(){
          if(cardsPlayed){return;}
          cardsPlayed=true;
          cards.forEach(function(card,index){
            var number=card.querySelector('.hex-number');
            var target=number
              ?parseInt(number.dataset.hexCountTarget,10)||0
              :0;
            var state={value:0};
            numberStates.push(state);
            // 1枚目の開始は維持し、後続カードは200ms間隔で表示する。
            cardTimers.push(window.setTimeout(function(){
              card.classList.add('is-card-visible');
              gsap.to(card,{
                autoAlpha:1,
                y:0,
                duration:.65,
                ease:'power3.out',
                onComplete:function(){clearMotionProperties(card);}
              });
              if(number){
                gsap.to(state,{
                  value:target,
                  duration:1.2,
                  delay:.18,
                  ease:'power3.out',
                  onUpdate:function(){
                    number.textContent=String(Math.round(state.value));
                  },
                  onComplete:function(){
                    number.textContent=String(target);
                    card.classList.add('is-count-complete');
                    gsap.to(number,{color:'#f7d04f',duration:.5});
                  }
                });
              }
            },index*200));
          });
        }
      });
    }

    function setupHeroAndWelcomeCatchRolls(){
      var characterPops=new WeakMap();
      var mobileWidth=window.matchMedia('(max-width:768px)');
      document.addEventListener('hex:character-copy-show',function(event){
        if(mobileWidth.matches||isReducedMotion())return;
        var stage=event.target;
        var pop=createCatchSubtitlePop(stage.querySelector('.hex-opening-sub'),function(){
          stage.dispatchEvent(new Event('hex:character-subtitle-start',{bubbles:true}));
        });
        if(pop){
          pop.reset();
          characterPops.set(stage,pop);
          pop.play(0);
        }
      });
      document.addEventListener('hex:character-copy-reset',function(event){
        var pop=characterPops.get(event.target);
        if(pop){pop.reset();characterPops.delete(event.target);}
      });
      setupHeroCatchRoll();
      var welcomeCopy=document.querySelector(
        '.hex-opening-copy-source.hex-welcome-copy,'+
        '.hex-welcome-wrap .hex-opening-copy-source'
      );
      var welcomeMain=welcomeCopy
        ?welcomeCopy.querySelector('.hex-opening-main')
        :null;
      var welcomeRoll=createCatchRoll(welcomeMain,true);

      if(isReducedMotion()){
        return;
      }

      if(!welcomeCopy||!welcomeRoll){
        return;
      }

      /* PCは丸画像の完成に合わせて再生。SPは本文と同時に静止表示する。 */
      var welcomePlayed=false;
      var welcomeSection=welcomeCopy.closest('.hex-welcome-wrap');

      function syncWelcomeCatch(){
        var isActive=welcomeSection&&
          welcomeSection.classList.contains('is-v2-circle-complete');

        if(isActive&&!mobileWidth.matches&&!welcomePlayed){
          welcomePlayed=true;
          welcomeRoll.play();
        }
      }

      new MutationObserver(syncWelcomeCatch).observe(
        welcomeSection||welcomeCopy,
        {
          attributes:true,
          attributeFilter:['class']
        }
      );

      document.addEventListener('hex:top-returned',function(){
        welcomePlayed=false;
        welcomeRoll.reset();
      });

      mobileWidth.addEventListener('change',function(){
        welcomePlayed=false;
        welcomeRoll.reset();
        syncWelcomeCatch();
      });

      syncWelcomeCatch();
    }

    function revealWithoutMotion(targets){
      if(!targets.length){
        return;
      }

      gsap.set(targets,{
        clearProps:
          'opacity,visibility,transform,filter,willChange'
      });

      targets.forEach(function(target){
        target.dataset.hexMotionInitialized='1';
      });
    }

    var welcomeTextItems=[],welcomeTextFrame=0;
    function queueWelcomeTextRender(){
      if(welcomeTextFrame)return;
      welcomeTextFrame=window.requestAnimationFrame(function(){
        welcomeTextFrame=0;
        var height=window.hexViewportHeight?window.hexViewportHeight():window.innerHeight;
        var scrollY=window.scrollY||window.pageYOffset||0;
        welcomeTextItems.forEach(function(item){
          if(!item.body.isConnected||item.complete)return;
          var rect=item.body.getBoundingClientRect();
          if(!rect.height)return;
          var progress=window.innerWidth<=768||isReducedMotion()?1:
            Math.max(0,Math.min(1,(height*.8-rect.top)/(rect.height+height*.2)));
          /* 初回だけ再生。途中でも戻りスクロールに入ったら全文を表示して確定する。 */
          if(progress>=1||item.progress>0&&scrollY<item.lastScrollY-.5){
            item.complete=true;
            progress=1;
          }
          progress=Math.max(item.progress,progress);
          item.progress=progress;
          item.lastScrollY=scrollY;
          var time=progress*(.8+Math.max(0,item.characters.length-1)*.02);
          item.characters.forEach(function(character,index){
            character.style.opacity=Math.max(0,Math.min(1,(time-index*.02)/.1));
          });
        });
      });
    }

    /* 通常WELCOME本文：固定・自動スクロールなしで、手動スクロールへ文字表示を同期。 */
    function setupWelcomeTextTargets(area){
      if(normalSp||isReducedMotion())return;
      var bodies=Array.prototype.slice.call(area.querySelectorAll('.welcome .text'));
      if(area!==document&&area.matches&&area.matches('.welcome .text'))bodies.unshift(area);
      bodies.forEach(function(body){
        // 人物紹介はCMS原稿を複製してから、専用の文字演出を適用する。
        if(body.hasAttribute('data-hex-scroll-body')||body.closest(
          '.hex-welcome-wrap,.hex-character-copy-stage,#gc_auto_frame_home_3,'+
          '.hex-opening,.hex-hero-wrap,.hex-motion-auto-off,[data-hex-motion-auto="off"],'+
          characterCopySourceSelector
        ))return;
        var nodes=[],characters=[];
        var walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT),node;
        while((node=walker.nextNode()))nodes.push(node);
        nodes.forEach(function(textNode){
          var value=textNode.nodeValue;
          if(!value||!value.trim())return;
          var segments=window.Intl&&Intl.Segmenter
            ?Array.from(new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(value),function(part){return part.segment;})
            :Array.from(value);
          var fragment=document.createDocumentFragment();
          segments.forEach(function(character){
            if(/^\s+$/.test(character)){
              fragment.appendChild(document.createTextNode(character));return;
            }
            var span=document.createElement('span');
            span.className='hex-scroll-body-char';span.textContent=character;
            fragment.appendChild(span);characters.push(span);
          });
          textNode.parentNode.replaceChild(fragment,textNode);
        });
        if(!characters.length)return;
        body.setAttribute('data-hex-scroll-body','');
        characters.forEach(function(character){character.style.opacity=0;});
        welcomeTextItems.push({body:body,characters:characters,progress:0,
          lastScrollY:window.scrollY||window.pageYOffset||0,complete:false});
        if(welcomeTextItems.length===1){
          window.addEventListener('scroll',queueWelcomeTextRender,{passive:true});
          window.addEventListener('resize',queueWelcomeTextRender,{passive:true});
          window.addEventListener('load',queueWelcomeTextRender,{once:true});
          ['hex:viewport-resize','hex:home-overlap-measured','hex:hero-layout-updated',
            'hex:hero-display-ready','hex:opening-finished'].forEach(function(name){
            document.addEventListener(name,queueWelcomeTextRender);
          });
          if(document.fonts){
            document.fonts.ready.then(queueWelcomeTextRender);
            document.fonts.addEventListener('loadingdone',queueWelcomeTextRender);
          }
        }
        if(window.ResizeObserver){
          var observer=new ResizeObserver(queueWelcomeTextRender);
          observer.observe(body);
        }
        queueWelcomeTextRender();
      });
    }

    function setupMotionTargets(scope){
      if(hexDeferHomeContent('motion-targets',function(){setupMotionTargets(document);}))return;
      var area=scope&&scope.querySelectorAll
        ?scope
        :document;

      setupWelcomeTextTargets(area);

      var revealSelector=[
        '.hex-motion-up',
        '.hex-motion-left',
        '.hex-motion-right',
        '.hex-motion-scale',
        '.hex-motion-fade'
      ].map(function(selector){
        return selector+
          ':not([data-hex-motion-initialized])';
      }).join(',');
      var reveals=Array.prototype.slice.call(
        area.querySelectorAll(revealSelector)
      );
      var staggers=Array.prototype.slice.call(
        area.querySelectorAll(
          '.hex-motion-stagger'+
          ':not([data-hex-motion-initialized])'
        )
      );
      var images=Array.prototype.slice.call(
        area.querySelectorAll(
          '.hex-motion-image'+
          ':not([data-hex-motion-initialized])'
        )
      );
      var parallax=Array.prototype.slice.call(
        area.querySelectorAll(
          '.hex-motion-parallax'+
          ':not([data-hex-motion-initialized])'
        )
      );
      var titleRolls=collectTopTitleRollTargets(area);

      /* 通常フェードの収集前に、見出しを専用モーションへ確定する */
      titleRolls.forEach(setupTopTitleRollTarget);
      var sectionTitleSelector='h2.hex-section-title[data-en]';
      if(area.matches&&area.matches(sectionTitleSelector))setupSectionTitlePopTarget(area);
      area.querySelectorAll(sectionTitleSelector).forEach(setupSectionTitlePopTarget);

      var autoReveals=collectAutoRevealTargets(area);
      var footerReveals=autoReveals.filter(function(target){
        return !!target.closest('.gc_auto_frame_footer')&&!isContactButtonTarget(target);
      });
      var contactReveals=autoReveals.filter(function(target){
        return isContactRevealTarget(target);
      });

      autoReveals=autoReveals.filter(function(target){
        return(
          (!target.closest('.gc_auto_frame_footer')||isContactButtonTarget(target))&&
          !isContactRevealTarget(target)
        );
      });

      /* 指定されたscope自身がモーション要素の場合も対象に含める */
      if(area!==document&&area.matches){
        if(area.matches(revealSelector)){
          reveals.unshift(area);
        }

        if(
          area.matches(
            '.hex-motion-stagger'+
            ':not([data-hex-motion-initialized])'
          )
        ){
          staggers.unshift(area);
        }

        if(
          area.matches(
            '.hex-motion-image'+
            ':not([data-hex-motion-initialized])'
          )
        ){
          images.unshift(area);
        }

        if(
          area.matches(
            '.hex-motion-parallax'+
            ':not([data-hex-motion-initialized])'
          )
        ){
          parallax.unshift(area);
        }

      }

      if(normalSp||isReducedMotion()){
        revealWithoutMotion(
          reveals.concat(
            staggers,
            images,
            parallax,
            autoReveals,
            contactReveals,
            footerReveals
          )
        );
        scheduleRefresh(0);
        return;
      }

      function outsideInitialViewport(targets){
        if(!initialViewport)return targets;
        return targets.filter(function(target){
          if(!isInitiallyVisible(target))return true;
          target.dataset.hexMotionInitialized='1';
          return false;
        });
      }
      // Measure before any reveal applies its initial scaling or offset.
      autoReveals=outsideInitialViewport(autoReveals);
      contactReveals=outsideInitialViewport(contactReveals);
      footerReveals=outsideInitialViewport(footerReveals);
      reveals=outsideInitialViewport(reveals);
      staggers=outsideInitialViewport(staggers);
      images=outsideInitialViewport(images);
      setupAutoRevealTargets(autoReveals);
      setupContactRevealTargets(contactReveals);
      setupFooterRevealTargets(footerReveals);
      reveals.forEach(setupRevealTarget);
      staggers.forEach(setupStaggerTarget);
      images.forEach(setupImageTarget);
      parallax.forEach(setupParallaxTarget);

      scheduleRefresh(0);
    }

    window.hexMotion={
      lenis:lenis,
      usesLenis:!!lenis,
      gsap:gsap,
      ScrollTrigger:normalSp?null:ScrollTrigger,
      refresh:function(scope){
        setupMotionTargets(scope||document);
      },
      refreshLayout:function(){
        if(hexDeferHomeContent('motion-layout',function(){scheduleRefresh(0);}))return;
        if(lenis){
          lenis.resize();
        }
        if(!normalSp)ScrollTrigger.refresh();
      },
      scrollTo:function(target,options){
        var settings=options||{};
        var targetTop;

        if(lenis){
          lenis.scrollTo(target,settings);
          return;
        }

        /* SPのアンカー移動はネイティブスクロールで上書き可能にする */
        if(typeof target==='number'){
          targetTop=target;
        }else if(target&&target.getBoundingClientRect){
          targetTop=
            target.getBoundingClientRect().top+
            window.pageYOffset+
            (Number(settings.offset)||0);
        }else{
          return;
        }

        window.scrollTo({
          top:Math.max(0,targetTop),
          left:0,
          behavior:settings.immediate?'auto':'smooth'
        });
      }
    };

    window.hexRefreshMotion=window.hexMotion.refresh;

    document.addEventListener(
      'hex:motion-refresh',
      function(event){
        setupMotionTargets(
          event.detail&&event.detail.scope
            ?event.detail.scope
            :document
        );
      }
    );

    function refreshAfterTopLayoutChange(event){
      if(hexDeferHomeContent('motion-layout',function(){scheduleRefresh(0);}))return;
      var syncAfterOpening=
        event&&event.type==='hex:opening-finished';

      /* DOM移動とCSS変数の反映後の座標で再計算する */
      window.requestAnimationFrame(function(){
        window.requestAnimationFrame(function(){
          if(syncAfterOpening&&lenis){
            lenis.scrollTo(window.scrollY,{
              immediate:true,
              force:true
            });
          }
          scheduleRefresh(0);
        });
      });
    }

    [
      'hex:hero-layout-updated',
      /* 手動操作時は停止後にオーバーラップの配置が確定する。 */
      'hex:home-overlap-measured',
      'hex:opening-finished'
    ].forEach(function(eventName){
      document.addEventListener(
        eventName,
        refreshAfterTopLayoutChange
      );
    });

    document.addEventListener(
      'hex:welcome-exit-ready',
      refreshAfterTopLayoutChange
    );

    /* フェードと見出しは下層ページと同じ初期化経路を使う */
    setupFoundedMotion();
    if(!document.querySelector('.hex-hero-wrap')){
      initialViewport={top:window.scrollY,bottom:window.scrollY+window.hexViewportHeight()};
    }
    setupMotionTargets(document);
    // 開幕1番もヒーロー・WELCOMEと同じロール演出を使用する。
    window.hexCreateCatchRoll=createCatchRoll;
    document.dispatchEvent(new Event('hex:catch-roll-ready'));
    setupHeroCatchRoll();
    if(!hexDeferHomeContent('welcome-motion',setupHeroAndWelcomeCatchRolls))setupHeroAndWelcomeCatchRolls();

    /* 初回の対象登録と位置計算が終わってから白カバーを外す */
    window.requestAnimationFrame(function(){
      window.requestAnimationFrame(finishMotionPreparation);
    });

    if(document.fonts&&document.fonts.ready){
      document.fonts.ready.then(function(){
        scheduleRefresh(0);
      });
    }

    if(document.readyState==='complete'){
      scheduleRefresh(0);
    }else{
      window.addEventListener('load',function(){
        scheduleRefresh(0);
      },{once:true});
    }

    window.addEventListener('hex:viewport-resize',function(){
      scheduleRefresh(160);
    },{passive:true});
  }

  function loadMotionLibraries(){
    loadLibrary(
      GSAP_URL,
      function(){
        return !!window.gsap;
      },
      function(){
        if(window.innerWidth<=768){
          waitForDomCompletion(initializeMotion);
          return;
        }
        loadLibrary(
          SCROLL_TRIGGER_URL,
          function(){
            return !!window.ScrollTrigger;
          },
          function(){
            /* SP・タッチ端末ではLenis本体も読み込まない */
            if(!shouldUseLenis()){
              waitForDomCompletion(initializeMotion);
              return;
            }

            loadLibrary(
              LENIS_URL,
              function(){
                return !!window.Lenis;
              },
              function(){
                waitForDomCompletion(initializeMotion);
              }
            );
          }
        );
      }
    );
  }

  if(document.body){
    startMotionPreparation();
  }else{
    hexReady(startMotionPreparation);
  }
  /* キャッチは先に準備し、スクロール演出の初期化は従来どおりload後に行う。 */
  hexReady(function(){
    if(!document.querySelector('.hex-hero-wrap'))return;
    /* キャッチだけはGSAP単体で準備でき、CMS全体の完成待ちは不要。 */
    window.hexPrepareHeroCatch=setupHeroCatchRoll;
    loadLibrary(GSAP_URL,function(){return !!window.gsap;},function(){
      window.hexCreateCatchRoll=createCatchRoll;
      setupHeroCatchRoll();
      document.dispatchEvent(new Event('hex:catch-roll-ready'));
    });
    var urls=[GSAP_URL];
    if(window.innerWidth>768){
      urls.push(SCROLL_TRIGGER_URL);
      if(shouldUseLenis())urls.push(LENIS_URL);
    }
    urls.forEach(function(url){
      if(Array.prototype.some.call(document.querySelectorAll('link[rel="preload"]'),function(link){
        return link.href===url&&link.as==='script';
      }))return;
      var link=document.createElement('link');
      link.rel='preload';link.as='script';link.href=url;
      document.head.appendChild(link);
    });
  });
  hexLoad(loadMotionLibraries);
})();

/* カスタムカーソル。ヒーローは通常の丸、職人だけClick表示。 */
hexReady(function(){
  var enabled=window.matchMedia(
    '(min-width:769px) and (hover:hover) and (pointer:fine) and '+
    '(prefers-reduced-motion:no-preference)'
  );
  if(!enabled.matches||document.querySelector('.hex-follow-cursor')){return;}

  var cursor=document.createElement('div');
  cursor.className='hex-follow-cursor';
  cursor.dataset.mode='normal';
  cursor.setAttribute('aria-hidden','true');
  var disc=document.createElement('span');
  disc.className='hex-follow-cursor-disc';
  var label=document.createElement('span');
  label.className='hex-follow-cursor-label';
  cursor.appendChild(disc);
  cursor.appendChild(label);
  var cursorHost=document.querySelector('.hex-hero-guide[open]')||document.body;
  cursorHost.appendChild(cursor);

  var targetX=0,targetY=0,currentX=0,currentY=0;
  var visible=false,dragHeld=false,frame=0,lastFrameTime=0,needsHitTest=false;

  function queueCursor(){
    if(visible&&!frame)frame=window.requestAnimationFrame(animate);
  }
  function queueHitTest(){
    if(!visible)return;
    needsHitTest=true;
    queueCursor();
  }

  function setMode(mode){
    if(cursor.dataset.mode===mode){return;}
    cursor.dataset.mode=mode;
    if(mode==='click'||mode==='home'){
      label.textContent=mode.toUpperCase();
      return;
    }
    label.textContent=mode==='normal'?'':
      mode.charAt(0).toUpperCase()+mode.slice(1);
  }

  function classify(){
    var element=document.elementFromPoint(targetX,targetY);
    if(!element){setMode('normal');return;}
    /* 別ページ扱いの動画iframeには親のマウス座標が届かない。 */
    if(element.tagName==='IFRAME'){hide();return;}
    var stage=element.closest('.hex-webgl-stage');
    if(dragHeld&&stage){setMode('normal');return;}
    /* CMSのロゴは画像や親要素に遷移処理を持つ場合がある。 */
    if(element.closest('.headermenu_type8 .headermenu_logo')){
      setMode('home');return;
    }
    /* CMSのメニューはリンク以外の要素にもクリック処理を持つ。 */
    if(element.closest(
      '.headermenu_type8 .menu_sub .menu_inner,'+
      '#gc_auto_frame_header_object_smartphone_hum_pupup .menu_inner_group,'+
      '#gc_auto_frame_header_object_smartphone_hum_pupup .menu_right > .menu_group > .menu_group_text,'+
      '.headermenu_type8 .pc_menu > .menu_group.menu_menu,'+
      '.bg_contactbutton > .menu_button'
    )){
      setMode('click');return;
    }
    /* 記事一覧とページ送りもCMSのdiv要素に遷移処理を持つ。 */
    var pageButton=element.closest('.bg_page_button .page_button');
    if(pageButton){
      setMode(pageButton.matches('.pagenow,.omission_button')?'normal':'click');
      return;
    }
    var detailPage=element.closest(
      '.gc_auto_frame_post_item_pager_prev_box,'+
      '.gc_auto_frame_post_item_pager_next_box'
    );
    if(detailPage){
      setMode(detailPage.classList.contains('hex-detail-pager-empty')?
        'normal':'click');
      return;
    }
    if(element.closest(
      '.gc_auto_frame_post_index_home_box_contents_cell_text_list,'+
      '.gc_auto_frame_post_index_box_contents_cell_text_list,'+
      '.gc_auto_frame_post_index_box_contents_cell_tile'
    )){
      setMode('click');return;
    }
    var clickable=element.closest(
      'a[href],button,[role="button"],[role="link"],'+
      'input[type="button"],input[type="submit"],summary'
    );
    if(clickable&&!clickable.matches(':disabled,[aria-disabled="true"]')){
      setMode('click');return;
    }
    if(stage&&window.hexHero&&window.hexHero.isCharacterAt&&
      window.hexHero.isCharacterAt(targetX,targetY)){
      setMode('click');return;
    }
    setMode('normal');
  }

  function animate(now){
    frame=0;
    if(!visible)return;
    /* 判定はマウスイベントごとではなく1フレームに一度、描画の前に行う。 */
    if(needsHitTest){needsHitTest=false;classify();}
    if(!visible)return;
    var elapsed=lastFrameTime?Math.min(64,Math.max(0,now-lastFrameTime)):1000/60;
    lastFrameTime=now;
    var dx=targetX-currentX,dy=targetY-currentY;
    var distance=Math.hypot(dx,dy);
    var settled=distance<.1;
    /* 50msの時定数で少し遅れて追従。描画頻度によらず同じ追従感を保つ。 */
    var follow=1-Math.exp(-elapsed/50);
    currentX=settled?targetX:currentX+dx*follow;
    currentY=settled?targetY:currentY+dy*follow;
    cursor.style.transform='translate3d('+currentX+'px,'+currentY+
      'px,0) translate(calc(-50% - var(--hex-follow-offset)),calc(-50% - var(--hex-follow-offset-y)))';
    var stretch=settled?1:1+Math.min(distance*.0018,.17);
    var angle=settled?0:Math.atan2(dy,dx)*180/Math.PI;
    disc.style.transform='rotate('+angle+'deg) scale('+stretch+','+
      (1/stretch)+')';
    if(!settled)queueCursor();
    else lastFrameTime=0;
  }

  function hide(){
    visible=false;
    dragHeld=false;
    lastFrameTime=0;
    needsHitTest=false;
    cursor.classList.remove('is-visible');
    if(frame){window.cancelAnimationFrame(frame);frame=0;}
  }

  document.addEventListener('hex:page-cover-start',hide);
  document.addEventListener('pointermove',function(event){
    if(document.documentElement.classList.contains('hex-page-yellow-covering')){hide();return;}
    if(event.pointerType!=='mouse'||!enabled.matches){hide();return;}
    targetX=event.clientX;
    targetY=event.clientY;
    if(!visible){
      visible=true;
      currentX=targetX;
      currentY=targetY;
      cursor.classList.add('is-visible');
    }
    queueHitTest();
  },{passive:true});
  document.addEventListener('pointerdown',function(event){
    if(event.pointerType!=='mouse'){return;}
    dragHeld=!!event.target.closest('.hex-webgl-stage');
    queueHitTest();
  },{passive:true});
  document.addEventListener('pointerup',function(){
    dragHeld=false;
    queueHitTest();
  },{passive:true});
  document.addEventListener('pointercancel',function(){
    dragHeld=false;
    queueHitTest();
  },{passive:true});
  document.addEventListener('pointerleave',hide,{passive:true});
  document.addEventListener('pointerover',function(event){
    if(event.target.tagName==='IFRAME'){hide();}
    else queueHitTest();
  },{passive:true});
  document.addEventListener('pointerout',function(event){
    if(event.relatedTarget&&event.relatedTarget.tagName==='IFRAME'){
      hide();
    }
  },{passive:true});
  document.addEventListener('visibilitychange',function(){
    if(document.hidden){hide();}
  });
  window.addEventListener('blur',hide);
  window.addEventListener('scroll',queueHitTest,{passive:true});
  window.addEventListener('hex:viewport-resize',queueHitTest,{passive:true});
  enabled.addEventListener('change',function(){
    if(!enabled.matches){hide();}
  });
});

/* ページ遷移：クリック位置の黄色からヘッダー下を覆い、既存の丸開きへ渡す。 */
hexReady(function(){
  var root=document.documentElement,cover=null,animation=null,sequence=0,recovery=0;
  var stoppedLenis=null;
  function preparePageIntro(url){
    var controller=new AbortController();
    var timeout=setTimeout(function(){controller.abort();},5000);
    return fetch(url,{credentials:'same-origin',signal:controller.signal}).then(function(response){
      if(!response.ok)throw new Error('intro response');
      return response.text();
    }).then(function(html){
      var page=new DOMParser().parseFromString(html,'text/html');
      var intro=page.querySelector('.pagetitle_type.pagetitle_type4 > .contents .hex-intro')||page.querySelector('.hex-intro');
      intro=hexCreateArticleLoadingIntro(page,new URL(url,location.href).searchParams,intro);
      if(!intro)return null;
      intro= document.importNode(intro,true);
      intro.querySelectorAll('script,style,link,iframe,object,embed').forEach(function(node){node.remove();});
      [intro].concat(Array.from(intro.querySelectorAll('*'))).forEach(function(node){
        Array.from(node.attributes).forEach(function(attr){
          if(attr.name==='id'||/^on/i.test(attr.name))node.removeAttribute(attr.name);
        });
      });
      intro.classList.add('hex-page-yellow-intro');
      return intro;
    }).catch(function(){return null;}).finally(function(){clearTimeout(timeout);});
  }
  function cleanup(){
    sequence+=1;clearTimeout(recovery);
    if(animation){animation.cancel();animation=null;}
    if(cover){cover.remove();cover=null;}
    root.classList.remove('hex-page-yellow-covering');
    if(stoppedLenis){stoppedLenis.start();stoppedLenis=null;}
  }
  window.addEventListener('pageshow',function(event){if(event.persisted)cleanup();});
  document.addEventListener('hex:history-page-swap',function(){
    if(cover)cleanup();
  });
  // CMSメニューの直接遷移を、既存headが扱える一時的な内部リンクへ渡す。
  document.addEventListener('click',function(event){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    var menu=event.target.closest&&event.target.closest('.headermenu_type8,#gc_auto_frame_header_object_smartphone_hum_pupup');
    if(!menu||event.target.closest('.menu-external,.headermenu_logo'))return;
    var source=event.target.closest('a[href],[onclick]');
    if(!source||!menu.contains(source))return;
    var url='';
    if(source.matches('a[href]')){
      if((source.target&&source.target!=='_self')||source.hasAttribute('download'))return;
      url=source.href;
    }else{
      var jump=(source.getAttribute('onclick')||'').match(/^\s*gc_click_page_jump\(\s*['"]([\w-]+)['"]\s*,\s*['"]([\w-]+)['"](?:\s*,\s*(\d+))?\s*\)\s*;?\s*$/);
      if(!jump)return;
      url=window.hexBuildUrl({dataset:{shortname:jump[1],pagetype:jump[2]}});
      if(url&&Number(jump[3])>0){
        var itemUrl=new URL(url,location.href);
        itemUrl.searchParams.set(HEX_IS_PRODUCTION?'v':'id',jump[3]);url=itemUrl.href;
      }
    }
    if(!url)return;
    var destination=new URL(url,location.href);
    var samePage=destination.pathname===location.pathname&&destination.search===location.search;
    if(destination.origin!==location.origin||!/^https?:$/.test(destination.protocol)||
      samePage&&(destination.hash||!document.querySelector('.hex-page-hero.is-hero-ready .hex-page-hero-loading-intro')))return;
    event.preventDefault();event.stopImmediatePropagation();
    var proxy=document.createElement('a');proxy.href=destination.href;
    proxy.dataset.hexPageTransition='true';proxy.dataset.hexHeaderIntro='true';
    if(menu.id==='gc_auto_frame_header_object_smartphone_hum_pupup'){
      proxy._hexCloseMenu=function(){
        var close=menu.querySelector('.closebutton');if(close)close.click();
      };
    }
    if(samePage)proxy.dataset.hexReplayIntro='true';
    proxy.style.display='none';document.body.appendChild(proxy);
    var box=source.getBoundingClientRect();
    var normalNavigation=proxy.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0,detail:1,
      clientX:event.detail?event.clientX:box.left+box.width/2,
      clientY:event.detail?event.clientY:box.top+box.height/2}));
    if(normalNavigation&&proxy._hexCloseMenu)proxy._hexCloseMenu();
    proxy.remove();
  },true);
  // 管理画面headの既存リスナーが遷移先を保存した後に処理する（captureにしない）。
  document.addEventListener('click',function(event){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    var link=event.target.closest&&event.target.closest('a[href]');
    if(!link||event.target.closest('.headermenu_logo')||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
    var internal=link.dataset.hexPageTransition==='true'||
      link.dataset.shortname&&link.dataset.pagetype&&(link.dataset.type||'internal')==='internal';
    if(!internal||link.dataset.type==='external'||(link.rel&&link.rel.split(/\s+/).indexOf('external')!==-1))return;
    var url;
    try{url=new URL(link.href,location.href);}catch(error){return;}
    var replayIntro=link.dataset.hexReplayIntro==='true';
    var closeMenu=link._hexCloseMenu;
    var cardModal=link.closest('.hex-hero-card-modal[open]');
    if(url.origin!==location.origin||!/^https?:$/.test(url.protocol)||
      !replayIntro&&url.pathname===location.pathname&&url.search===location.search)return;
    if(cover){event.preventDefault();return;}
    if(!window.hexPageTransition||
      (root.classList.contains('hex-page-handoff-active')&&!root.classList.contains('hex-history-navigation'))||
      window.matchMedia('(prefers-reduced-motion:reduce)').matches||!Element.prototype.animate)return;
    // 既存のページ間View Transitionが有効なリンクだけを対象にする。
    try{
      var saved=JSON.parse(sessionStorage.getItem('hex-page-transition-v1')||'null');
      if(!replayIntro&&(!saved||saved.url!==url.href||Date.now()-saved.time>45000))return;
    }catch(error){return;}
    var width=root.clientWidth,height=root.clientHeight;
    var rect=link.getBoundingClientRect();
    var x=event.detail?event.clientX:Math.max(0,Math.min(width,rect.left+rect.width/2));
    var y=event.detail?event.clientY:Math.max(0,Math.min(height,rect.top+rect.height/2));
    var cursor=document.querySelector('.hex-follow-cursor.is-visible');
    var radius=cursor?Math.max(9,cursor.getBoundingClientRect().width/2):9;
    var end=Math.ceil(Math.max(Math.hypot(x,y),Math.hypot(width-x,y),
      Math.hypot(x,height-y),Math.hypot(width-x,height-y)))+2;
    event.preventDefault();
    try{
      if(!replayIntro&&link.dataset.hexHeaderIntro==='true'){
        sessionStorage.setItem('hex-header-intro-v1',JSON.stringify({url:url.href,time:Date.now()}));
      }else sessionStorage.removeItem('hex-header-intro-v1');
    }catch(error){}
    // メニューは導入文を先に配置し、丸が広がり切ったフレームで表示する。
    var preparedIntro=replayIntro?Promise.resolve(null):preparePageIntro(url.href);
    cover=document.createElement('div');cover.className='hex-page-yellow-cover';
    var loadingLabel=cover.appendChild(hexCreateLoadingLabel());
    loadingLabel.hidden=true;
    cover.setAttribute('aria-hidden','true');
    hexAddLoadingHeaderLogo(cover);
    var origin=' at '+x+'px '+y+'px)';
    cover.style.clipPath='circle('+radius+'px'+origin;
    document.body.appendChild(cover);
    if(cardModal){
      try{
        // A modal dialog sits in the browser's top layer, above document z-index.
        cover.setAttribute('popover','manual');
        cover.showPopover();
      }catch(error){
        cover.removeAttribute('popover');
        cardModal.close();
      }
    }
    root.classList.add('hex-page-yellow-covering');
    document.dispatchEvent(new Event('hex:page-cover-start'));
    var lenis=window.hexMotion&&window.hexMotion.lenis;
    if(lenis&&!lenis.isStopped){stoppedLenis=lenis;lenis.stop();}
    var run=++sequence;
    preparedIntro.then(function(introPreview){
      if(run===sequence&&!replayIntro&&!introPreview)loadingLabel.hidden=false;
    });
    try{
      animation=cover.animate([
        {clipPath:'circle('+radius+'px'+origin},
        {clipPath:'circle('+end+'px'+origin}
      ],{duration:650,easing:'cubic-bezier(.65,0,.35,1)',fill:'forwards'});
      Promise.all([animation.finished,preparedIntro]).then(function(results){
        if(run!==sequence)return;
        var introPreview=results[1];
        if(cardModal&&cardModal.open)cardModal.close();
        // 拡大途中も背景ごとメニューを残し、黄色で覆い終えてから閉じる。
        if(closeMenu)closeMenu();
        if(replayIntro){
          cleanup();
          document.dispatchEvent(new Event('hex:replay-page-intro'));
          return;
        }
        if(introPreview){
          cover.appendChild(introPreview);
          introPreview.appendChild(loadingLabel);
          cover.classList.add('is-intro-visible');
          loadingLabel.hidden=false;
          try{sessionStorage.setItem('hex-header-intro-v1',JSON.stringify({
            url:url.href,time:Date.now(),displayedAt:Date.now()
          }));}catch(error){}
        }
        // 黄色で覆われた旧ページのスナップショットから、head側の丸開きへ接続。
        requestAnimationFrame(function(){requestAnimationFrame(function(){
          if(run===sequence)location.assign(url.href);
        });});
        recovery=setTimeout(cleanup,20000);
      }).catch(function(){if(run===sequence){cleanup();location.assign(url.href);}});
    }catch(error){cleanup();location.assign(url.href);}
  });
});

/* =======================================
   HTML配置位置で表示：5行の斜めハッシュタグ（自動ループ）
   HTML: .hex-hashtag-source 内に文言をp要素で5行登録。
   data-overlap="true"で直前のコンテンツへオーバーラップする。
======================================= */
(function(){
  'use strict';
  function hashtagEdgeColor(section,last){
    if(!section)return '#fafafa';
    function solid(value){return value&&value!=='transparent'&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(value);}
    function edge(node){
      if(node.matches('script,style,link,template,.hex-hashtag-source,.hex-hashtag-banner,.hex-bg-start,.hex-bg-end,.hex-rise-start,.hex-rise-veil'))return null;
      var style=getComputedStyle(node);
      if(style.display==='none'||style.visibility==='hidden')return null;
      if(node.matches('.hex-bg-range')){
        var range=style.getPropertyValue('--hex-bg-range-color').trim();
        if(solid(range))return range;
      }
      /* 共通範囲がある場合だけ、その境界側を優先。無関係な子カードは参照しない。 */
      var ranges=Array.from(node.querySelectorAll('.hex-bg-range')).filter(function(item){
        return getComputedStyle(item).display!=='none'&&item.getBoundingClientRect().height>0;
      });
      if(ranges.length){
        var boundary=ranges[last?ranges.length-1:0];
        var color=getComputedStyle(boundary).getPropertyValue('--hex-bg-range-color').trim();
        if(solid(color))return color;
      }
      /* 外側から継承された次セクションの変数を色の根拠にしない。 */
      if(solid(style.backgroundColor))return style.backgroundColor;
      var children=Array.from(node.children);
      if(last)children.reverse();
      for(var i=0;i<children.length;i++){
        var child=children[i];
        if(child.getBoundingClientRect().height<=0)continue;
        var found=edge(child);
        if(found)return found;
      }
      return null;
    }
    var color=edge(section);
    if(color)return color;
    for(var parent=section.parentElement;parent;parent=parent.parentElement){
      var style=getComputedStyle(parent);
      if(parent.matches('.hex-bg-range')){
        color=style.getPropertyValue('--hex-bg-range-color').trim();
        if(solid(color))return color;
      }
      if(solid(style.backgroundColor))return style.backgroundColor;
    }
    return '#fafafa';
  }
  function hashtagNeighbor(stage,direction){
    /* CMSの背景専用レイヤーは本文ではないため、空でも高さがあっても除外する。
       HTML配置位置から前後を探し、セクションや帯そのものは移動しない。 */
    for(var branch=stage;branch&&branch!==document.body;branch=branch.parentElement){
      for(var node=branch[direction];node;node=node[direction]){
        if(node.matches('script,style,link,template,.hex-hashtag-source,.hex-hashtag-banner,.hex-bg-start,.hex-bg-end,.hex-rise-start,.hex-rise-veil,.background_color'))continue;
        var style=getComputedStyle(node);
        if(style.display==='none'||style.visibility==='hidden'||node.getBoundingClientRect().height<=0)continue;
        return node;
      }
    }
    return null;
  }
  function initializeHexHashtagSource(source){
    if(!source||(source._hexHashtagStage&&source._hexHashtagStage.parentNode)){return;}
    var entries=Array.prototype.slice.call(source.querySelectorAll('p'),0,5);
    if(entries.length!==5){return;}
    var stage=document.createElement('div');
    stage.className='hex-hashtag-banner hex-motion-auto-off is-paused';
    stage.setAttribute('role','group');
    stage.setAttribute('aria-label','北陸エクステリアの暮らしと庭づくり');
    var tilt=document.createElement('div');
    tilt.className='hex-hashtag-tilt';
    stage.appendChild(tilt);
    var rows=[];
    var defaultSpeeds=[72,86,64,80,68];
    entries.forEach(function(entry,index){
      var text=entry.textContent.replace(/\s+/g,' ').trim();
      var row=document.createElement('div');
      row.className='hex-hashtag-row';
      var track=document.createElement('div');
      track.className='hex-hashtag-track';
      row.appendChild(track);
      tilt.appendChild(row);
      rows.push({row:row,track:track,text:text||' ',
        speed:Math.min(200,Math.max(20,Number(entry.getAttribute('data-speed'))||
          defaultSpeeds[index]))});
    });
    /* HTMLを置いた位置にそのまま生成し、別セクションへ移動しない。 */
    stage.classList.add('hex-hashtag-standalone');
    if(String(source.getAttribute('data-overlap')).trim().toLowerCase()==='true'){
      stage.classList.add('hex-hashtag-overlap');
      stage._hexHashtagOverlapBack=function(){return hashtagNeighbor(stage,'previousElementSibling');};
    }
    source.parentNode.insertBefore(stage,source);
    source._hexHashtagStage=stage;
    source.hidden=true;
    function syncTriangleColors(){
      var previous=hashtagNeighbor(stage,'previousElementSibling');
      var next=hashtagNeighbor(stage,'nextElementSibling');
      var before=hashtagEdgeColor(previous,true);
      var after=hashtagEdgeColor(next,false);
      if(stage.style.getPropertyValue('--hex-hashtag-before-bg')!==before){
        stage.style.setProperty('--hex-hashtag-before-bg',before);
      }
      if(stage.style.getPropertyValue('--hex-hashtag-after-bg')!==after){
        stage.style.setProperty('--hex-hashtag-after-bg',after);
      }
    }
    syncTriangleColors();
    window.addEventListener('load',syncTriangleColors,{once:true});
    window.addEventListener('hex:viewport-resize',syncTriangleColors,{passive:true});
    document.addEventListener('hex:home-overlap-measured',syncTriangleColors);

    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    function syncPause(){
      // Overlap setup can move the band after the observer's last entry.
      // Check its current position rather than keeping that stale entry.
      var rect=stage.getBoundingClientRect();
      var inView=rect.height>0&&rect.bottom>=-100&&rect.top<=window.innerHeight+100;
      stage.classList.toggle('is-paused',!inView||document.hidden||reduced.matches);
    }
    var pauseFrame=0;
    function queuePause(){
      if(!pauseFrame)pauseFrame=requestAnimationFrame(function(){pauseFrame=0;syncPause();});
    }
    window.addEventListener('scroll',queuePause,{passive:true});
    window.addEventListener('hex:viewport-resize',queuePause,{passive:true});
    document.addEventListener('hex:home-overlap-measured',queuePause);
    document.addEventListener('hex:hero-layout-updated',queuePause);
    var lastWidth=0;
    function rebuild(force){
      syncTriangleColors();
      var width=stage.clientWidth;
      if(!width||(!force&&width===lastWidth)){return;}
      lastWidth=width;
      rows.forEach(function(item,index){
        var group=document.createElement('span');
        group.className='hex-hashtag-group';
        var phrase=document.createElement('span');
        phrase.className='hex-hashtag-phrase';
        phrase.textContent=item.text;
        group.appendChild(phrase);
        item.track.textContent='';
        item.track.appendChild(group);
        // Measure before rotation: the transformed bounding box includes the tilt.
        var phraseWidth=Math.max(phrase.offsetWidth,1);
        /* 回転前の実幅に合わせて繰り返し、短い文言でも空白を作らない。 */
        var count=Math.max(1,Math.ceil((item.row.clientWidth+128)/phraseWidth));
        count=Math.min(200,count);
        for(var n=1;n<count;n++){
          var copy=phrase.cloneNode(true);
          copy.setAttribute('aria-hidden','true');
          group.appendChild(copy);
        }
        var distance=parseFloat(window.getComputedStyle(group).width)||group.offsetWidth;
        var duplicate=group.cloneNode(true);
        duplicate.setAttribute('aria-hidden','true');
        item.track.appendChild(duplicate);
        var speed=item.speed*Math.max(.55,Math.min(1,width/1600));
        item.track.style.setProperty('--hex-hashtag-distance',distance+'px');
        item.track.style.setProperty('--hex-hashtag-duration',(distance/speed)+'s');
        item.track.style.setProperty('--hex-hashtag-delay',(-distance/speed*(index*.13))+'s');
      });
    }
    rebuild(true);
    if(window.ResizeObserver){
      var resizeObserver=new ResizeObserver(function(){rebuild(false);});
      resizeObserver.observe(stage);
    }else{
      window.addEventListener('hex:viewport-resize',function(){rebuild(false);},{passive:true});
    }
    if(document.fonts&&document.fonts.ready){
      document.fonts.ready.then(function(){rebuild(true);});
    }
    if(window.IntersectionObserver){
      var visibilityObserver=new IntersectionObserver(syncPause,{rootMargin:'100px'});
      visibilityObserver.observe(stage);
    }
    document.addEventListener('visibilitychange',syncPause);
    if(reduced.addEventListener){reduced.addEventListener('change',syncPause);}
    syncPause();
    /* Lenis/ScrollTriggerのrefreshに依存せず、生成後の帯を重なり対象へ登録。 */
    document.dispatchEvent(new CustomEvent('hex:hashtag-ready',{detail:{stage:stage}}));
    document.dispatchEvent(new CustomEvent("hex:hero-layout-updated"));
    /* 挿入した帯の高さを既存のスクロール位置計算にも反映する。 */
    if(window.innerWidth>768&&window.ScrollTrigger){window.ScrollTrigger.refresh();}
  }
  function initializeHexHashtags(){
    document.querySelectorAll('.hex-hashtag-source').forEach(initializeHexHashtagSource);
  }
  hexReady(function(){
    initializeHexHashtags();
    /* CMSが本文を後から挿入する実機でも、最初のDOMContentLoadedだけに依存しない。 */
    var queued=false;
    new MutationObserver(function(records){
      var added=records.some(function(record){
        // CMS may populate the five paragraphs after inserting an empty source.
        var target=record.target.nodeType===1?record.target:record.target.parentElement;
        if(target&&target.closest('.hex-hashtag-source'))return true;
        return Array.from(record.addedNodes).some(function(node){
          return node.nodeType===1&&(node.matches('.hex-hashtag-source')||node.querySelector('.hex-hashtag-source'));
        });
      });
      if(added&&!queued){
        queued=true;
        requestAnimationFrame(function(){queued=false;initializeHexHashtags();});
      }
    }).observe(document.body,{childList:true,subtree:true});
  });
  hexLoad(initializeHexHashtags);
})();


/* TikTok：サムネイル一覧から中央再生へ切り替える。 */
(function(){
 'use strict';
 var origin='https://www.tiktok.com';
 var mobile=window.matchMedia('(max-width:768px)');
 var cards=[];
 var activeCard=null;
 function send(card,type){
  var frame=card&&card.querySelector('.hex-tiktok-frame');
  if(frame&&frame.contentWindow){
   frame.contentWindow.postMessage({'x-tiktok-player':true,type:type},origin);
  }
 }
 function pauseOthers(current){
  cards.forEach(function(card){if(card!==current){send(card,'pause');}});
 }
 function status(card,value){
  var label=card.querySelector('.hex-tiktok-status');
  if(label){label.textContent=value;label.hidden=!value;}
 }
 function reset(card){
  var frame=card.querySelector('.hex-tiktok-frame');
  if(!frame)return;
  frame.remove();
  card.querySelector('.hex-tiktok-screen').classList.remove('is-loaded');
  status(card,'');
  if(activeCard===card)activeCard=null;
 }
 function play(card,carousel,focusPlayer){
  if(card.querySelector('.hex-tiktok-frame'))return;
  activeCard=card;
  pauseOthers(card);
  var screen=card.querySelector('.hex-tiktok-screen');
  var frame=document.createElement('iframe');
  frame.className='hex-tiktok-frame';
  frame.title='北陸エクステリア TikTok動画 '+(cards.indexOf(card)+1);
  frame.allow='autoplay; fullscreen; encrypted-media';
  frame.allowFullscreen=true;
  frame.src=origin+'/player/v1/'+card.dataset.videoId+
   '?autoplay=1&controls=1&description=0&music_info=0&loop=0&rel=0'+(carousel?'&muted=1':'');
  frame.addEventListener('load',function(){
   if(!frame.isConnected)return;
   screen.classList.add('is-loaded');
   status(card,'');
   if(focusPlayer&&document.activeElement===document.body)frame.focus({preventScroll:true});
  },{once:true});
  screen.appendChild(frame);
 }
 function setupGrid(grid,items){
  var selected=0,mode='',cleanup=null;
  items.forEach(function(card,index){card.dataset.hexTiktokIndex=index;});
  grid.dataset.sliderSp='normal';
  function setMode(nextMode){
   items.forEach(reset);
   if(cleanup)cleanup();
   mode=nextMode;
   grid.dataset.sliderPc=mobile.matches?'scroll':mode;
   cleanup=setupCardCarousel(grid,mode,{
    index:selected,
    onMoveStart:mode==='normal'?function(){reset(items[selected]);}:null,
    onSettled:mode==='normal'?function(index){
     selected=index;
     play(items[index],true,false);
    }:null
   });
   document.dispatchEvent(new Event('hex:card-slider-mode-changed'));
  }
  function syncMode(){setMode(mobile.matches?'normal':'scroll');}
  if(mobile.addEventListener)mobile.addEventListener('change',syncMode);
  else mobile.addListener(syncMode);
  grid.addEventListener('click',function(event){
   var poster=event.target.closest('.hex-tiktok-poster');
   if(!poster)return;
   var index=Number(poster.closest('.hex-tiktok-card').dataset.hexTiktokIndex);
   if(!items[index])return;
   selected=index;
   if(mode==='scroll')setMode('normal');
   play(items[index],true,event.detail===0);
  });
  document.addEventListener('click',function(event){
   if(mobile.matches||mode!=='normal')return;
   var path=event.composedPath();
   if(path.includes(grid)&&path.some(function(node){
    return node.matches&&node.matches('.hex-card-carousel-slide,.hex-card-carousel-arrow,.hex-card-carousel-controls');
   }))return;
   setMode('scroll');
  });
  syncMode();
 }
 function init(){
  document.querySelectorAll('.hex-tiktok-card[data-video-id]').forEach(function(card){
   if(card.dataset.hexTiktokReady){return;}
   var id=card.dataset.videoId;
   var button=card.querySelector('.hex-tiktok-poster');
   var screen=card.querySelector('.hex-tiktok-screen');
   if(!/^\d+$/.test(id)||!button||!screen){return;}
   card.dataset.hexTiktokReady='1';
   cards.push(card);
   var device=document.createElement('div');
   device.className='hex-tiktok-device';
   hexApplyCardColors(device,card.dataset);
   screen.before(device);
   device.appendChild(screen);
  });
  document.querySelectorAll('.hex-tiktok-grid').forEach(function(grid){
   var items=Array.from(grid.children);
   if(items.length&&items.every(function(card){return cards.includes(card);})){setupGrid(grid,items);}
  });
  cards.forEach(function(card){
   if(card.dataset.hexTiktokIndex!==undefined)return;
   card.querySelector('.hex-tiktok-poster').addEventListener('click',function(){play(card,false,true);});
  });
 }
 window.addEventListener('message',function(event){
  if(event.origin!==origin||!event.data||event.data['x-tiktok-player']!==true){return;}
  var current=cards.find(function(card){
   var frame=card.querySelector('.hex-tiktok-frame');
   return frame&&frame.contentWindow===event.source;
  });
  if(!current){return;}
  var data=event.data;
  if(data.type==='onPlayerReady'){
   current.querySelector('.hex-tiktok-screen').classList.add('is-loaded');
   status(current,'');
   var shouldPlay=current===activeCard&&!document.hidden;
   if(shouldPlay&&current.dataset.hexTiktokIndex!==undefined)send(current,'mute');
   send(current,shouldPlay?'play':'pause');
  }else if(data.type==='onStateChange'&&data.value===1){
   if(document.hidden){send(current,'pause');return;}
   activeCard=current;
   pauseOthers(current);
   status(current,'');
  }else if(data.type==='onPlayerError'){
   var error=data.value||{};
   if(error.errorCode===3002){status(current,'プレイヤーの再生ボタンを押してください');}
   else{status(current,'再生できない場合は下の「TikTokで見る」をご利用ください');}
  }
 });
 document.addEventListener('visibilitychange',function(){
  if(document.hidden){cards.forEach(function(card){send(card,'pause');});}
 });
 if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init,{once:true});}
 else{init();}
})();


/* Lower-page heroes */
(function(){
  'use strict';
  if(hexShouldHidePageHero())return;
  var root=document.documentElement;
  var scrollLocks=new Set(),heldLenis=null,resumeLenis=false,lockFrame=0;
  function preventScroll(event){
    if(event.type==='keydown'){
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Spacebar'].indexOf(event.key)===-1)return;
    }
    if(event.cancelable)event.preventDefault();
  }
  function syncScrollLock(){
    scrollLocks.forEach(function(hero){if(hero.isConnected===false)scrollLocks.delete(hero);});
    if(!scrollLocks.size){releaseScrollLock();return;}
    // 共通モーションが後から初期化される場合も、待機中はLenisを止める。
    var lenis=window.hexMotion&&window.hexMotion.lenis;
    if(lenis&&lenis!==heldLenis){
      heldLenis=lenis;resumeLenis=!lenis.isStopped;lenis.stop();
    }
    lockFrame=requestAnimationFrame(syncScrollLock);
  }
  function releaseScrollLock(){
    if(scrollLocks.size)return;
    cancelAnimationFrame(lockFrame);
    document.documentElement.classList.remove('hex-page-intro-scroll-lock');
    window.removeEventListener('wheel',preventScroll,true);
    window.removeEventListener('touchmove',preventScroll,true);
    window.removeEventListener('keydown',preventScroll,true);
    if(heldLenis&&resumeLenis)heldLenis.start();
    heldLenis=null;resumeLenis=false;
  }
  function lockIntroScroll(hero){
    scrollLocks.add(hero);
    if(scrollLocks.size===1){
      document.documentElement.classList.add('hex-page-intro-scroll-lock');
      window.addEventListener('wheel',preventScroll,{passive:false,capture:true});
      window.addEventListener('touchmove',preventScroll,{passive:false,capture:true});
      window.addEventListener('keydown',preventScroll,{capture:true});
      syncScrollLock();
    }
    return function(){scrollLocks.delete(hero);releaseScrollLock();};
  }
  window.addEventListener('pagehide',function(){scrollLocks.clear();releaseScrollLock();});
  function nextSectionColor(hero){
    var frame=hero.closest?hero.closest('[id^="gc_auto_frame_"],.gc_auto_frame_page_title'):null;
    var current=frame||hero,next=null;
    // タイトルの親階層が異なるページでも、直後の表示ブロックを探す。
    while(current&&!next){
      var sibling=current.nextElementSibling;
      while(sibling){
        var box=sibling.getBoundingClientRect();
        var style=getComputedStyle(sibling);
        if(box.height>0&&style.display!=='none'&&style.visibility!=='hidden'&&style.position!=='fixed'){
          next=sibling;break;
        }
        sibling=sibling.nextElementSibling;
      }
      current=current.parentElement;
    }
    hero._hexNextSection=next;
    if(!next)return '#fafafa';
    var rect=next.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+1;
    var color=null;
    function solid(value){return value&&value!=='transparent'&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(value);}
    // 次セクションの天端を覆う背景だけを対象にし、途中の別色は拾わない。
    [next].concat(Array.from(next.querySelectorAll('*'))).forEach(function(node){
      var r=node.getBoundingClientRect(),st=getComputedStyle(node);
      if(st.display==='none'||st.visibility==='hidden'||st.position==='fixed'||st.opacity==='0')return;
      if(r.left<=x&&r.right>x&&r.top<=y&&r.bottom>y){
        if(solid(st.backgroundColor))color=st.backgroundColor;
        var before=getComputedStyle(node,'::before');
        if(before.content&&before.content!=='none'&&before.content!=='normal'&&
          before.position==='absolute'&&before.top==='0px'&&before.bottom==='0px'&&solid(before.backgroundColor))color=before.backgroundColor;
      }
    });
    if(color)return color;
    for(var parent=next.parentElement;parent;parent=parent.parentElement){
      var background=getComputedStyle(parent).backgroundColor;
      if(solid(background))return background;
    }
    return '#fafafa';
  }
  function init(hero){
    if(hero.classList.contains('hex-page-hero'))return;
    var contents=hero.querySelector(':scope > .contents');
    var heading=hero.querySelector('.bg_text h1');
    if(!contents||!heading)return;
    var handoff=window.hexPageTransition;
    var source=document.querySelector('.hex-anchor-source');
    var expectsNav=!!(contents.querySelector('.hex-anchor-nav')||
      (source&&source.textContent.split('|').some(function(label){return label.trim();})&&
        document.querySelector('h2, .hex-anchor-target')));
    var intro=contents.querySelector('.hex-intro')||document.querySelector('.hex-intro');
    intro=hexCreateArticleLoadingIntro(document,new URLSearchParams(window.location.search),intro);
    var headerIntro=!!(!hexHistoryNavigation&&intro&&handoff&&handoff.headerIntro);
    var waitForHandoff=!!(!hexHistoryNavigation&&expectsNav&&handoff&&handoff.incoming&&!headerIntro);
    var skipIntro=hexHistoryNavigation||waitForHandoff;
    hero.classList.add('hex-page-hero','is-hero-loading');
    hero.setAttribute('aria-busy',headerIntro?'false':'true');
    var unlockScroll=hexHistoryNavigation?function(){}:lockIntroScroll(hero);
    if(intro){
      contents.appendChild(intro);
      intro.classList.add('hex-page-hero-loading-intro');
      intro.appendChild(hexCreateLoadingLabel());
      intro.setAttribute('aria-hidden',skipIntro?'true':'false');
      if(skipIntro)intro.style.setProperty('display','none','important');
    }
    var main=document.createElement('div');main.className='hex-page-hero-main';
    Array.from(contents.children).forEach(function(child){
      if(child!==intro&&!child.matches('.hex-anchor-source,.hex-home-anchor-source,.hex-anchor-nav,.hex-anchor-nav-placeholder'))main.appendChild(child);
    });
    contents.insertBefore(main,contents.firstChild);
    main.setAttribute('inert','');
    var loadingCover=null;
    function showLoadingCover(){
      if(loadingCover)return;
      loadingCover=document.createElement('div');
      loadingCover.className='hex-page-yellow-cover hex-page-hero-viewport-cover';
      if(intro){
        loadingCover.classList.add('is-intro-visible');
        intro.classList.add('hex-page-yellow-intro');
        loadingCover.appendChild(intro);
      }else{
        loadingCover.appendChild(hexCreateLoadingLabel());
      }
      hexAddLoadingHeaderLogo(loadingCover);
      document.body.appendChild(loadingCover);
    }
    if(!skipIntro)showLoadingCover();
    var nav=contents.querySelector('.hex-anchor-nav');
    if(nav)nav.setAttribute('inert','');
    function finishHandoffPage(){
      hero.classList.remove('is-hero-loading','is-hero-revealing');
      hero.classList.add('is-hero-ready');
      hero.setAttribute('aria-busy','false');
      main.removeAttribute('inert');
      if(nav)nav.removeAttribute('inert');
      unlockScroll();layout();
    }
    if(waitForHandoff)handoff.forceReady=finishHandoffPage;
    var decor=document.createElement('div');
    decor.className='hex-page-hero-decor';decor.setAttribute('aria-hidden','true');
    hero.insertBefore(decor,hero.firstChild);
    var resizeFrame=0,layoutObserver=null,observedNav=null;
    var pageViewportWidth=0;
    function syncPageViewportHeight(){
      var width=window.innerWidth;
      if(width<=768){
        // アドレスバー伸縮による高さ変更は保持し、幅変更時だけ取り直す。
        if(width!==pageViewportWidth){
          hero.style.setProperty('--hex-viewport-height',window.hexViewportHeight()+'px');
        }
      }else{
        hero.style.removeProperty('--hex-viewport-height');
      }
      pageViewportWidth=width;
    }
    function fitTitle(){
      var style=getComputedStyle(heading,'::after');
      var text=style.content;
      if(!text||text==='none'||text==='normal')return;
      try{text=JSON.parse(text);}catch(error){text=text.replace(/^['"]|['"]$/g,'');}
      var measure=document.createElement('span');
      measure.textContent=text;
      measure.style.cssText='position:absolute;visibility:hidden;pointer-events:none;white-space:pre;width:max-content;';
      measure.style.fontFamily=style.fontFamily;
      measure.style.fontWeight=style.fontWeight;
      measure.style.fontStyle=style.fontStyle;
      measure.style.fontSize='100px';
      // Oleo Scriptの字形の張り出しも、切り抜き領域と幅制限に含める。
      measure.style.paddingInline='.2em';
      measure.style.boxSizing='content-box';
      measure.style.fontStretch=style.fontStretch;
      measure.style.fontKerning=style.fontKerning;
      measure.style.letterSpacing=style.letterSpacing==='normal'?'normal'
        :(parseFloat(style.letterSpacing)/(parseFloat(style.fontSize)||100))+'em';
      hero.appendChild(measure);
      var width=measure.getBoundingClientRect().width;
      if(width>0){
        // 1000px以上は964px、未満は左右16pxを残して文字幅を合わせる。
        var limit=window.innerWidth<1000?Math.max(1,window.innerWidth-32):964;
        // Staffなどの短い見出しは、幅いっぱいまで過度に拡大しない。
        var size=Math.min(128,100*limit/width);
        measure.style.fontSize=size+'px';
        width=measure.getBoundingClientRect().width;
        if(width>limit)size*=limit/width;
        hero.style.setProperty('--hex-page-title-size',size+'px');
      }
      measure.remove();
    }
    function layout(){
      syncPageViewportHeight();
      // ナビはload後に生成されるため、初期化時の参照を固定しない。
      var currentNav=contents.querySelector('.hex-anchor-nav');
      if(currentNav)nav=currentNav;
      if(nav){
        hero.classList.add('has-hero-nav');
        if(hero.classList.contains('is-hero-loading')||hero.classList.contains('is-hero-revealing'))nav.setAttribute('inert','');
        else nav.removeAttribute('inert');
        if(layoutObserver&&observedNav!==nav){layoutObserver.observe(nav);observedNav=nav;}
      }
      fitTitle();
      var probe=document.createElement('div');
      probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:0;';
      probe.style.height=window.innerWidth<=768
        ?'var(--header_height_smartphone, clamp(64px,20vw,80px))'
        :'var(--header_height,80px)';
      hero.appendChild(probe);
      var header=probe.getBoundingClientRect().height||80;probe.remove();
      hero.style.setProperty('--hex-page-header',header+'px');
      if(nav){
        var surface=nextSectionColor(hero);
        hero.style.setProperty('--hex-page-nav-background',surface);
        var nextSection=hero._hexNextSection;
        if(nextSection){
          nextSection.classList.add('hex-page-hero-following');
          nextSection.style.setProperty('--hex-page-following-surface',surface);
        }
        if(!nav.classList.contains('is-fixed')){
          var heroRect=hero.getBoundingClientRect();
          var imageHeight=Math.max(0,Math.min(heroRect.height,nav.getBoundingClientRect().top-heroRect.top));
          hero.style.setProperty('--hex-page-image-height',imageHeight+'px');
        }
        syncHeroCover();
      }
      hero.dispatchEvent(new Event('hex:page-hero-layout',{bubbles:true}));
    }
    function syncHeroCover(){
      if(!nav)return;
      var header=parseFloat(hero.style.getPropertyValue('--hex-page-header'))||80;
      var rect=hero.getBoundingClientRect();
      hero.classList.toggle('is-hero-covered',rect.bottom<=header||rect.top>=window.hexViewportHeight());
      if(!hero.classList.contains('is-hero-loading')&&!hero.classList.contains('is-hero-revealing')){
        var decorRect=decor.getBoundingClientRect();
        var crop=Math.max(0,Math.min(decorRect.height,decorRect.bottom-rect.bottom));
        var bounds='inset(0px 0px '+crop+'px 0px)';
        decor.style.setProperty('clip-path',bounds);
        decor.style.setProperty('-webkit-clip-path',bounds);
      }
    }
    contents.addEventListener('hex:anchor-nav-ready',layout);
    window.addEventListener('scroll',syncHeroCover,{passive:true});
    function queueLayout(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(layout);}
    layout();
    // 導入文は背景画像やページ全体のloadを待たず、配置後の描画から表示する。
    // ページ本体の丸開きは下のPromise.allで引き続き画像・フォントを待つ。
    if(headerIntro){
      requestAnimationFrame(function(){requestAnimationFrame(function(){
        document.documentElement.classList.add('hex-header-intro-ready');
      });});
    }
    // 通常は導入文を最低2秒表示。共通内部リンクの遷移は固定待機を省く。
    var introReady=hexHistoryNavigation?Promise.resolve():intro&&!skipIntro?new Promise(function(resolve){
      function beginIntro(){requestAnimationFrame(function(){
        var displayedAt=headerIntro&&handoff.introDisplayedAt;
        setTimeout(resolve,displayedAt?Math.max(0,2000-(Date.now()-displayedAt)):2000);
      });}
      if(headerIntro&&document.documentElement.classList.contains('hex-page-handoff-active')&&
        !document.documentElement.classList.contains('hex-header-intro-ready')){
        var handoffObserver=new MutationObserver(function(){
          if(document.documentElement.classList.contains('hex-page-handoff-active')&&
            !document.documentElement.classList.contains('hex-header-intro-ready'))return;
          handoffObserver.disconnect();beginIntro();
        });
        handoffObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
      }else beginIntro();
    }):!expectsNav?new Promise(function(resolve){
      requestAnimationFrame(function(){setTimeout(resolve,650);});
    }):Promise.resolve();
    window.addEventListener('load',queueLayout,{once:true});
    window.addEventListener('hex:viewport-resize',queueLayout,{passive:true});
    if(window.visualViewport)window.addEventListener('hex:viewport-resize',queueLayout,{passive:true});
    if(window.ResizeObserver){
      layoutObserver=new ResizeObserver(queueLayout);
      layoutObserver.observe(contents);layoutObserver.observe(main);
      if(nav)layoutObserver.observe(nav);
    }
    new MutationObserver(function(records){
      if(records.some(function(record){return Array.from(record.addedNodes).some(function(node){
        return node.nodeType===1&&node.matches('.hex-anchor-nav,.hex-anchor-nav-placeholder');
      });}))queueLayout();
    }).observe(contents,{childList:true,subtree:true});
    if(document.fonts)document.fonts.ready.then(queueLayout);
    function revealPage(replay){
      if(waitForHandoff&&!replay){finishHandoffPage();return;}
      // 欠番しかない場合も、従来色のタイトルで表示を完了する。
      if(intro)intro.setAttribute('aria-hidden','true');
      if(loadingCover){
        if(intro){
          intro.classList.remove('hex-page-yellow-intro');
          contents.appendChild(intro);
        }else loadingCover.querySelector('.hex-simple-loader-label').remove();
        loadingCover.setAttribute('aria-hidden','true');
      }
      var layers=[contents,decor];
      var reduced=(!replay&&root.classList.contains('hex-history-navigation'))||
        window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var rect=(loadingCover||hero).getBoundingClientRect();
      var radius=Math.hypot(rect.width/2,rect.height/2)+4;
      function clip(size){
        if(loadingCover){
          loadingCover.style.maskImage='radial-gradient(circle, transparent '+size+'px, #000 '+(size+1)+'px)';
          return;
        }
        var value='circle('+size+'px at 50% 50%)';
        layers.forEach(function(layer){
          layer.style.setProperty('clip-path',value);
          layer.style.setProperty('-webkit-clip-path',value);
        });
      }
      function finishReveal(){
        if(loadingCover){loadingCover.remove();loadingCover=null;}
        layers.forEach(function(layer){
          layer.style.removeProperty('clip-path');
          layer.style.removeProperty('-webkit-clip-path');
        });
        hero.classList.remove('is-hero-revealing');
        main.removeAttribute('inert');
        if(nav)nav.removeAttribute('inert');
        hero.setAttribute('aria-busy','false');
        unlockScroll();
        layout();
      }
      if(!reduced)clip(1);
      hero.classList.remove('is-hero-loading');
      hero.classList.add('is-hero-ready');
      layout();
      if(reduced){finishReveal();return;}
      hero.classList.add('is-hero-revealing');
      var started=null;
      function revealFrame(now){
        if(hero.isConnected===false||root.classList.contains('hex-history-navigation')){
          finishReveal();
          return;
        }
        if(started===null)started=now;
        var progress=Math.min(1,(now-started)/1100);
        // 開幕と同じ1.1秒・中央起点・三次のイーズインアウト。
        var eased=progress<.5?4*progress*progress*progress:1-Math.pow(-2*progress+2,3)/2;
        clip(1+(radius-1)*eased);
        if(progress<1){requestAnimationFrame(revealFrame);}
        else{finishReveal();}
      }
      requestAnimationFrame(revealFrame);
    }
    Promise.all([introReady,document.fonts?document.fonts.ready:Promise.resolve()]).then(revealPage);
    document.addEventListener('hex:replay-page-intro',function(){
      if(!intro||!hero.isConnected||!hero.classList.contains('is-hero-ready')||hero.classList.contains('is-hero-revealing'))return;
      hero.classList.remove('is-hero-ready');
      hero.classList.add('is-hero-loading');
      hero.setAttribute('aria-busy','true');
      intro.style.removeProperty('display');
      intro.setAttribute('aria-hidden','false');
      showLoadingCover();
      main.setAttribute('inert','');
      unlockScroll=lockIntroScroll(hero);
      var lenis=window.hexMotion&&window.hexMotion.lenis;
      if(lenis)lenis.scrollTo(0,{immediate:true,force:true});
      else window.scrollTo({top:0,left:0,behavior:'instant'});
      layout();
      requestAnimationFrame(function(){setTimeout(function(){revealPage(true);},2000);});
    });
  }
  function scan(){document.querySelectorAll('.pagetitle_type.pagetitle_type4').forEach(init);}
  hexReady(scan);
  hexLoad(scan);
  // HOPWEBのページ差し替えにも対応
  hexReady(function(){
    var queued=false;
    new MutationObserver(function(records){
      var relevant=records.some(function(record){return Array.from(record.addedNodes).some(function(node){
        return node.nodeType===1&&(node.matches('.pagetitle_type4')||node.querySelector('.pagetitle_type4'));
      });});
      if(relevant&&!queued){queued=true;requestAnimationFrame(function(){queued=false;scan();});}
    }).observe(document.body,{childList:true,subtree:true});
  });
})();

/* アンカーナビのバー：左端固定、右端をスクロール量に合わせて伸ばす */
(function(){
  'use strict';
  function init(nav){
    if(nav.classList.contains('hex-anchor-progress-bar'))return;
    var list=nav.querySelector('.hex-anchor-nav-list');
    var bar=nav.querySelector('.hex-anchor-scrollbar');
    if(!list||!bar)return;
    nav.classList.add('hex-anchor-progress-bar');
    var frame=0;
    function update(){
      if(nav.dataset.hexAnchorTouching==='1')return;
      var visible=list.clientWidth,total=list.scrollWidth,max=total-visible,width=bar.clientWidth;
      if(width<=0)return;
      var count=list.querySelectorAll('.hex-anchor-nav-link').length;
      var initial=width/Math.max(1,count);
      var progress=max>1?Math.max(0,Math.min(1,list.scrollLeft/max)):1;
      var length=initial+(width-initial)*progress;
      nav.style.setProperty('--hex-anchor-progress-width',length+'px');
    }
    function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(update);}
    list.addEventListener('scroll',queue,{passive:true});
    nav.addEventListener('hex:anchor-touch-release',queue);
    window.addEventListener('hex:viewport-resize',queue,{passive:true});
    if(window.ResizeObserver){var observer=new ResizeObserver(queue);observer.observe(list);observer.observe(bar);}
    update();
  }
  function scan(){document.querySelectorAll('.hex-anchor-nav').forEach(init);}
  hexReady(scan);hexLoad(scan);
  hexReady(function(){
    var queued=false;
    new MutationObserver(function(records){
      var relevant=records.some(function(record){return Array.from(record.addedNodes).some(function(node){
        return node.nodeType===1&&(node.matches('.hex-anchor-nav,.hex-anchor-scrollbar')||node.querySelector('.hex-anchor-nav,.hex-anchor-scrollbar'));
      });});
      if(relevant&&!queued){queued=true;requestAnimationFrame(function(){queued=false;scan();});}
    }).observe(document.body,{childList:true,subtree:true});
  });
})();

/* 共通オーバーラップ：CSS stickyで固定し、前のコンテンツを白い幕で弱める */
(function(){
  'use strict';
  var entries=[],managed=[],measureFrame=0,measureTimer=0,lastScrollTime=0,sizeObserver=null;
  var reduced=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  var snapRanges=[],snapTimer=0,snapSafetyTimer=0;
  var snapGesture=null,snapPending=false,snapActive=false,snapLenis=null,snapRunId=0;
  var snapBlockedTouch=false;
  var snapInputLocked=false,snapOrigin=0,snapDestination=0;
  var homeWheelLast=0,homeWheelDirection=0,homeWheelConsumed=false;
  var snapHeaderHeight=80;
  var welcomeAnchorSnapLanding=null;
  function setSnapInputLock(locked){
    snapInputLocked=locked;
    document.documentElement.classList.toggle('hex-overlap-snap-animating',locked);
  }
  function updateSnapInputLock(){
    if(!snapActive||!snapInputLocked)return;
    var distance=Math.abs(snapDestination-snapOrigin);
    if(distance<1||Math.abs(scrollPosition()-snapOrigin)>=distance*.5)setSnapInputLock(false);
  }
  function snapEnabled(){
    /* 自動着地は下層ページのアンカーナビ区間だけに限定する。 */
    if(!snapRanges.length||homeFoundedSection())return false;
    /* SPはページ種別を問わず、オーバーラップ着地の自動スナップを行わない。 */
    if(window.innerWidth<=768)return false;
    if(reduced&&reduced.matches)return false;
    if(window.innerWidth<=768&&window.hexMotion&&window.hexMotion.usesLenis)return false;
    if(window.hexMotion&&window.hexMotion.lenis&&window.hexMotion.lenis.isStopped)return false;
    if(window.visualViewport&&window.visualViewport.scale>1.05)return false;
    if(document.activeElement&&document.activeElement.matches('input,textarea,select,[contenteditable="true"]'))return false;
    if(document.documentElement.matches('.hex-opening-lock,.hex-hero-manual-lock,.hex-page-intro-scroll-lock,.hex-calendar-modal-open,.lenis-stopped,:has(.hex-hero-guide[open])'))return false;
    return getComputedStyle(document.body).position!=='fixed';
  }
  function snapExcluded(target,event){
    if(!target||target.nodeType!==1)return true;
    if(target.closest('input,textarea,select,iframe,canvas,[contenteditable="true"],[data-lenis-prevent],.hex-gallery,.hex-webgl-stage'))return true;
    var anchorNav=target.closest('.hex-anchor-nav');
    var navVerticalWheel=!!(anchorNav&&window.innerWidth>768&&event&&
      event.type==='wheel'&&!event.shiftKey&&Math.abs(event.deltaY||0)>0&&
      Math.abs(event.deltaY||0)>=Math.abs(event.deltaX||0));
    if(anchorNav&&!navVerticalWheel)return true;
    // ナビ上の縦ホイールは固定ナビ・横スクロール枠を通してページスナップへ渡す。
    for(var node=target;node&&node!==document.body;node=node.parentElement){
      var style=getComputedStyle(node);
      // 下層タイトルの固定レイヤーはページ内容。固定UIとして除外しない。
      var welcomeCopy=node.matches('.hex-v2-welcome-copy-stage')&&snapRanges.some(function(range){
        var position=scrollPosition();
        return range.welcomeAnchor&&(range.welcomeAnchorEntrance
          ?position<=range.to+2:position>=range.from-2);
      });
      if(style.position==='fixed'&&!node.matches('.hex-page-hero-main,.hex-page-hero-decor')&&!welcomeCopy&&!(navVerticalWheel&&node===anchorNav))return true;
      if(/auto|scroll/.test(style.overflowY)&&node.scrollHeight>node.clientHeight+1)return true;
      if(/auto|scroll/.test(style.overflowX)&&node.scrollWidth>node.clientWidth+1&&
        !(navVerticalWheel&&(node===anchorNav||node.closest('.hex-anchor-nav')===anchorNav)))return true;
    }
    return false;
  }
  function chooseSnapTarget(ranges,position,gesture,viewport){
    /* 下方向の大きな操作でWELCOME下端区間を飛び越えても停止点を見失わない。 */
    if(gesture.kind==='wheel'&&gesture.travel>0){
      var entrance=ranges.find(function(item){
        return item.welcomeAnchorEntrance&&gesture.scrollStart<item.to-2&&
          position>=item.from-2;
      });
      if(entrance)return entrance.to;
      var headerRange=ranges.find(function(item){
        return item.welcomeAnchor&&!item.welcomeAnchorEntrance&&
          gesture.scrollStart>=item.from-2&&gesture.scrollStart<item.to-2&&
          position>=item.from-2;
      });
      if(headerRange)return headerRange.to;
    }
    /* 逆方向も、固定ナビから下端へ戻る区間を越えても停止点を保持する。 */
    if(gesture.kind==='wheel'&&gesture.travel<0){
      var returning=ranges.find(function(item){
        return item.welcomeAnchor&&!item.welcomeAnchorEntrance&&
          gesture.scrollStart>item.from+2&&position<=item.to+2;
      });
      if(returning)return returning.from;
    }
    var range=null;
    for(var i=0;i<ranges.length;i++){
      if(position>ranges[i].from+2&&position<ranges[i].to-2){range=ranges[i];break;}
    }
    if(!range)return null;
    // PCは切り替え区間でのホイール1操作から、その方向の停止点へ進む。
    if(gesture.kind==='wheel')return gesture.travel>0?range.to:range.from;
    var progress=(position-range.from)/(range.to-range.from);
    var deliberate=Math.abs(gesture.travel)>=Math.min(80,viewport*.12);
    var flick=Math.abs(gesture.velocity)>=.35&&Math.abs(gesture.travel)>=24;
    if(deliberate||flick)return gesture.travel>0?range.to:range.from;
    return progress>=.5?range.to:range.from;
  }
  function notifyWelcomeAnchorSnap(){
    var landing=welcomeAnchorSnapLanding;
    welcomeAnchorSnapLanding=null;
    if(landing&&Math.abs(scrollPosition()-landing.target)<=3){
      document.dispatchEvent(new Event(landing.atHeader
        ?'hex:home-anchor-header-landed':'hex:home-anchor-bottom-landed'));
    }
  }
  function cancelSnap(stopAnimation){
    welcomeAnchorSnapLanding=null;
    clearTimeout(snapTimer);clearTimeout(snapSafetyTimer);
    snapTimer=0;snapPending=false;snapGesture=null;
    setSnapInputLock(false);snapBlockedTouch=false;
    snapRunId++;
    if(stopAnimation&&snapActive){
      if(snapLenis)snapLenis.scrollTo(scrollPosition(),{immediate:true});
      else window.scrollTo({top:scrollPosition(),behavior:'instant'});
    }
    snapActive=false;snapLenis=null;
  }
  function settleSnap(){
    snapTimer=0;
    if(snapActive){
      // Lenisによる着地完了はonCompleteで判定し、途中のscrollendでは解除しない。
      if(snapLenis)return;
      if(Math.abs(scrollPosition()-snapDestination)>3){
        snapTimer=setTimeout(settleSnap,80);return;
      }
      snapActive=false;setSnapInputLock(false);clearTimeout(snapSafetyTimer);
      notifyWelcomeAnchorSnap();return;
    }
    if(!snapPending||!snapGesture||snapGesture.touching)return;
    snapPending=false;
    refreshHomeSnapRanges();
    if(!snapEnabled())return;
    var position=scrollPosition();
    var capturedTarget=snapGesture.welcomeBottomTarget;
    if(capturedTarget==null&&Math.abs(position-snapGesture.scrollStart)<3)return;
    var target=capturedTarget==null
      ?chooseSnapTarget(snapRanges,position,snapGesture,window.hexViewportHeight())
      :capturedTarget;
    if(target===null)return;
    var welcomeRange=snapRanges.find(function(range){
      return range.welcomeAnchor&&(range.welcomeAnchorEntrance
        ?Math.abs(range.to-target)<1
        :Math.abs(range.from-target)<1||Math.abs(range.to-target)<1);
    });
    // 画面下端とヘッダー下端、それぞれの着地後に0.5秒待機する。
    welcomeAnchorSnapLanding=welcomeRange?{target:target,
      atHeader:!welcomeRange.welcomeAnchorEntrance&&Math.abs(welcomeRange.to-target)<1}:null;
    if(homeFoundedSection())homeWheelConsumed=true;
    snapActive=true;
    snapOrigin=position;snapDestination=target;
    setSnapInputLock(true);
    var run=++snapRunId;
    snapLenis=window.innerWidth>768&&window.hexMotion&&window.hexMotion.lenis||null;
    if(snapLenis){
      // 既存のPCスクロールと同じLenisへ移動先を渡し、慣性を引き継いで着地する。
      snapLenis.scrollTo(target,{duration:.75,lock:false,easing:function(t){return 1-Math.pow(1-t,3);},
        onComplete:function(){
          if(run!==snapRunId)return;
          snapActive=false;snapLenis=null;setSnapInputLock(false);clearTimeout(snapSafetyTimer);
          notifyWelcomeAnchorSnap();
        }});
    }else{
      // SPおよびLenisなしの環境はブラウザのsmooth scrollで着地する。
      window.scrollTo({top:target,behavior:'smooth'});
    }
    snapSafetyTimer=setTimeout(function(){
      if(run===snapRunId){
        welcomeAnchorSnapLanding=null;
        if(snapLenis)snapLenis.scrollTo(scrollPosition(),{immediate:true,force:true});
        snapActive=false;snapLenis=null;setSnapInputLock(false);
      }
    },2000);
  }
  function scheduleSnap(){
    clearTimeout(snapTimer);
    if(snapPending||snapActive)snapTimer=setTimeout(settleSnap,snapGesture&&snapGesture.kind==='wheel'?180:160);
  }
  function onSnapTouchStart(event){
    if(snapInputLocked){snapBlockedTouch=true;return;}
    cancelSnap(true);
    if(window.innerWidth>768||!snapEnabled()||event.touches.length!==1||snapExcluded(event.target,event))return;
    var touch=event.touches[0];
    snapGesture={touching:true,x:touch.clientX,y:touch.clientY,lastY:touch.clientY,
      lastTime:Date.now(),velocity:0,travel:0,vertical:false,scrollStart:scrollPosition(),scrollLast:scrollPosition()};
  }
  function onSnapTouchMove(event){
    if(snapInputLocked||snapBlockedTouch){if(event.cancelable)event.preventDefault();return;}
    if(!snapGesture)return;
    if(event.touches.length!==1){cancelSnap(false);return;}
    var touch=event.touches[0],now=Date.now();
    var dx=touch.clientX-snapGesture.x,dy=snapGesture.y-touch.clientY;
    if(Math.abs(dx)>Math.abs(dy)*1.2&&Math.abs(dx)>12){cancelSnap(false);return;}
    snapGesture.vertical=Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx);
    snapGesture.travel=dy;
    snapGesture.velocity=(snapGesture.lastY-touch.clientY)/Math.max(1,now-snapGesture.lastTime);
    snapGesture.lastY=touch.clientY;snapGesture.lastTime=now;
  }
  function onSnapTouchEnd(event){
    if(snapBlockedTouch){if(!event.touches.length)snapBlockedTouch=false;return;}
    if(snapActive)return;
    if(!snapGesture)return;
    if(event.touches.length){cancelSnap(false);return;}
    snapGesture.touching=false;
    if(!snapGesture.vertical){cancelSnap(false);return;}
    if(Date.now()-snapGesture.lastTime>120)snapGesture.velocity=0;
    snapPending=true;scheduleSnap();
  }
  function onSnapWheel(event){
    if(document.documentElement.classList.contains('hex-home-anchor-landing-hold')){
      if(event.cancelable)event.preventDefault();
      if(event.stopImmediatePropagation)event.stopImmediatePropagation();
      return;
    }
    if(!snapEnabled())return;
    if(homeFoundedSection()){
      refreshHomeSnapRanges();
      if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaY)<1||
        Math.abs(event.deltaX)>Math.abs(event.deltaY)||snapExcluded(event.target,event))return;
      var direction=event.deltaY>0?1:-1,now=Date.now();
      var continuation=homeWheelConsumed&&direction===homeWheelDirection&&now-homeWheelLast<300;
      homeWheelLast=now;homeWheelDirection=direction;
      // 同じホイール操作の残りを別の自動着地として再登録しない。
      if(continuation){
        if(event.cancelable)event.preventDefault();
        if(event.stopImmediatePropagation)event.stopImmediatePropagation();
        return;
      }
      if(!snapInputLocked)homeWheelConsumed=false;
    }
    if(snapInputLocked){
      if(event.cancelable)event.preventDefault();
      if(event.stopImmediatePropagation)event.stopImmediatePropagation();
      return;
    }
    if(snapActive)cancelSnap(true);
    if(window.innerWidth<=768||event.ctrlKey||event.shiftKey||event.defaultPrevented||
      !snapEnabled()||snapExcluded(event.target,event))return;
    if(Math.abs(event.deltaY)<1||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
    if(!snapGesture||snapGesture.kind!=='wheel'||!snapPending){
      snapGesture={kind:'wheel',touching:false,scrollStart:scrollPosition(),travel:0,velocity:0};
    }
    /* WELCOME下端だけは入力を先取りし、慣性が着地点を越える前にLenisへ渡す。 */
    var position=scrollPosition();
    var wheelDistance=event.deltaY*(event.deltaMode===1?16:
      event.deltaMode===2?window.hexViewportHeight():1);
    var landingRange=snapRanges.find(function(range){
      if(!range.welcomeAnchor)return false;
      if(event.deltaY>0){
        if(range.welcomeAnchorEntrance){
          return position<range.to-2&&position+Math.max(0,wheelDistance)>=range.from-2;
        }
        /* 下端着地の次の操作では、ナビ下端＝ヘッダー下端へ移動する。 */
        return position>=range.from-2&&position<range.to-2;
      }
      return !range.welcomeAnchorEntrance&&position>range.from+2&&
        position+Math.min(0,wheelDistance)<=range.to+2;
    });
    if(landingRange&&event.cancelable){
      event.preventDefault();
      if(event.stopImmediatePropagation)event.stopImmediatePropagation();
      snapGesture.travel=event.deltaY;
      snapGesture.welcomeBottomTarget=event.deltaY>0?landingRange.to:landingRange.from;
      snapPending=true;
      settleSnap();
      return;
    }
    // 連続したホイールイベントは1操作として扱う。方向変更は最後の入力を優先。
    snapGesture.travel=event.deltaY;
    snapPending=true;scheduleSnap();
  }
  function sectionSibling(node,direction){
    for(var sibling=node&&node[direction];sibling;sibling=sibling[direction]){
      if(sibling.matches('script,style,link,template,.hex-rise-start,.hex-rise-veil'))continue;
      var style=getComputedStyle(sibling);
      if(style.display!=='none'&&style.position!=='fixed'&&sibling.getBoundingClientRect().height>0)return sibling;
    }
    return null;
  }
  function pair(marker){
    var front=marker.closest('.hex-bg-range');
    var body=marker.closest('.content_body');
    var boundary=front||marker;
    if(!front&&body){
      while(boundary.parentElement&&boundary.parentElement!==body)boundary=boundary.parentElement;
      front=sectionSibling(boundary,'nextElementSibling');
      if(body.querySelector('.hex-bg-start')&&(!front||!front.matches('.hex-bg-range')))return null;
    }
    if(!front){
      var frame=marker.closest('[id^="gc_auto_frame_"],.gc_auto_frame_page_title');
      boundary=frame||marker;
      var standalone=boundary===marker||(!boundary.textContent.trim()&&!boundary.querySelector('img,video,canvas,iframe,form,input,button,a,h1,h2,h3'));
      front=standalone?sectionSibling(boundary,'nextElementSibling'):boundary;
    }
    var back=sectionSibling(boundary,'previousElementSibling');
    while(!back&&boundary.parentElement&&boundary.parentElement!==document.body){
      boundary=boundary.parentElement;
      back=sectionSibling(boundary,'previousElementSibling');
    }
    return back&&front&&back!==front?{back:back,front:front}:null;
  }
  function prepareFlow(node){
    var wrappers='.gc_auto_body,.gc_auto_frame_spotitem,.gc_auto_frame_spotitem_box,'+
      '.gc_auto_frame_spotitem_body,.gc_auto_frame_spotitem_basewidth,'+
      '[id^="gc_auto_frame_"],.bg_post_index,.post_index,.post_index_contents,'+
      '.content,.content_body,.hex-bg-range';
    for(var parent=node;parent&&parent!==document.body;parent=parent.parentElement){
      if(parent.matches('header,.bg_headermenu')||getComputedStyle(parent).position==='fixed')break;
      if(parent.matches(wrappers))parent.classList.add('hex-rise-flow-root');
    }
  }
  function originalNode(node){return node._hexRiseItem?node._hexRiseItem.node:node;}
  function raiseFollowing(entry){
    for(var branch=entry.front;branch&&branch!==document.body&&!branch.contains(entry.back);branch=branch.parentElement){
      for(var node=branch;node;node=node.nextElementSibling){
        if(node===entry.back||node.contains(entry.back)||node.matches('script,style,link,template'))continue;
        if(getComputedStyle(node).position==='fixed')continue;
        node.classList.add('hex-rise-front-layer');
      }
    }
  }
  function previousContents(entry){
    // トップはCMSのセクション単位で、直前の一つだけを固定する。
    if(entry.home||entry.hashtag||entry.stack)return [entry.back];
    var blocks=[];
    for(var branch=entry.front;branch&&branch!==document.body;branch=branch.parentElement){
      for(var sibling=branch.previousElementSibling;sibling;sibling=sibling.previousElementSibling){
        var node=originalNode(sibling);
        if(node.matches('script,style,link,template,.hex-rise-start,.hex-rise-veil,.pin-spacer'))continue;
        if(node.matches('header,.bg_headermenu')||node.querySelector('header,.bg_headermenu,.hex-page-hero')||node.matches('.hex-page-hero'))continue;
        var style=getComputedStyle(node);
        if(style.display==='none'||node.getBoundingClientRect().height<=0)continue;
        if(blocks.indexOf(node)===-1)blocks.push(node);
      }
    }
    var back=originalNode(entry.back);
    if(blocks.indexOf(back)===-1&&!back.matches('.hex-page-hero')&&!back.querySelector('.hex-page-hero'))blocks.push(back);
    return blocks;
  }
  function homeFoundedSection(){
    return typeof HOME_SECTIONS!=='undefined'
      ?document.getElementById(HOME_SECTIONS.ABOUT):null;
  }
  function homeOverlapSections(){
    var founded=homeFoundedSection();
    if(!founded)return [];
    /* 非対象セクションも残し、実際の直前コンテンツを背面に選ぶ。 */
    var sections=[];
    Object.keys(HOME_SECTIONS).forEach(function(key){
      var sectionId=HOME_SECTIONS[key];
      // タブ用データと固定フッターは独立した本文境界にしない。
      if(sectionId===HOME_SECTIONS.NEWS||sectionId===HOME_SECTIONS.BLOG||
        sectionId===HOME_SECTIONS.FIXED_FOOTER)return;
      var node=document.getElementById(sectionId);
      if(node&&sections.indexOf(node)===-1)sections.push(node);
    });
    var footer=document.querySelector('.gc_auto_frame_footer');
    if(footer&&sections.indexOf(footer)===-1)sections.push(footer);
    return sections.filter(function(node){
      // フッターへ移動した施工エリア等は、フッター全体の一部として扱う。
      if(sections.some(function(parent){return parent!==node&&parent.contains(node);}))return false;
      if(!(founded.compareDocumentPosition(node)&4))return false;
      var style=getComputedStyle(node);
      return style.display!=='none'&&style.visibility!=='hidden'&&
        style.position!=='fixed'&&node.getBoundingClientRect().height>0;
    }).sort(function(a,b){return a.compareDocumentPosition(b)&4?-1:1;});
  }
  function isHomeOverlapTarget(section){
    if(!section)return false;
    /* フッターはお問い合わせの下へ通常の文書フローで配置する。 */
    if(section.id===HOME_SECTIONS.FOOTER||section.matches('.gc_auto_frame_footer,.hex-footer-frame'))return false;
    /* お問い合わせは従来どおり個別に常時対象とする。 */
    if(section.id===HOME_SECTIONS.CONTACT)return true;
    if(typeof HOME_OVERLAP_SECTIONS==='undefined')return false;
    var targets=HOME_OVERLAP_SECTIONS[window.innerWidth<=768?'SP':'PC'];
    return Array.isArray(targets)&&targets.indexOf(section.id)!==-1;
  }
  function scanHome(){
    var sections=homeOverlapSections();
    var founded=homeFoundedSection();
    // PC/SPをまたぐ幅変更では、対象外になった境界と装飾を取り除く。
    var removed=false;
    entries=entries.filter(function(entry){
      if((entry.stack&&entry.front.classList.contains('hex-card-stack-section'))||!entry.home||isHomeOverlapTarget(entry.front))return true;
      if(sizeObserver)sizeObserver.unobserve(entry.front);
      entry.marker.remove();delete entry.front._hexHomeRiseMarker;
      entry.front.classList.remove('hex-home-overlap-front');
      if(entry.addedRound)entry.front.classList.remove('hex-bg-round-top');
      if(entry.front._hexOverlapCornerFill){
        entry.front._hexOverlapCornerFill.remove();delete entry.front._hexOverlapCornerFill;
      }
      removed=true;return false;
    });
    if(removed){
      cancelSnap(true);
      document.querySelectorAll('.hex-rise-front-layer').forEach(function(node){node.classList.remove('hex-rise-front-layer');});
      entries.forEach(raiseFollowing);
    }
    sections.forEach(function(front,index){
      if(!isHomeOverlapTarget(front))return;
      var back=index?sections[index-1]:founded;
      if(!back)return;
      applySharedOverlapShape(front);
      var marker=front._hexHomeRiseMarker;
      if(!marker){
        marker=document.createElement('div');
        marker.className='hex-rise-start';
        marker.setAttribute('aria-hidden','true');
        marker.setAttribute('data-hex-home-overlap','auto');
        front.parentNode.insertBefore(marker,front);
        front._hexHomeRiseMarker=marker;
      }
      if(marker._hexRiseEntry){
        // カレンダー非表示・施工エリア移動後も、表示中の直前セクションを背面に使う。
        var existing=marker._hexRiseEntry;
        if(existing.back!==back){
          existing.back=back;existing.foundedEnd=back===founded;
          prepareFlow(back);raiseFollowing(existing);
        }
        return;
      }
      var entry={marker:marker,back:back,front:front,
        blocks:[],start:0,home:true,foundedEnd:back===founded};
      marker._hexRiseEntry=entry;entries.push(entry);
      front.classList.add('hex-home-overlap-front');
      // 明示範囲にはその形状を使用。外側の固定角丸を二重に重ねない。
      entry.addedRound=!front.classList.contains('hex-overlap-shaped-front')&&!front.classList.contains('hex-home-has-bg-range')&&!front.classList.contains('hex-bg-round-top');
      if(entry.addedRound)front.classList.add('hex-bg-round-top');
      prepareFlow(front);prepareFlow(entry.back);raiseFollowing(entry);
      if(sizeObserver)sizeObserver.observe(front);
    });
  }
  function scrollPosition(){return window.scrollY||window.pageYOffset||document.documentElement.scrollTop||0;}
  function fixedHeaderHeight(){
    // clamp等の式もブラウザで解決し、PC/SPのヘッダー指定に合わせる。
    var probe=document.createElement('div');
    probe.style.cssText='position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;';
    probe.style.height=window.innerWidth<=768
      ?'var(--header_height_smartphone,clamp(64px,20vw,80px))'
      :'var(--header_height,80px)';
    document.body.appendChild(probe);
    var height=probe.getBoundingClientRect().height||80;probe.remove();return height;
  }
  var landingDepthCache=new WeakMap();
  function sectionLandingOffset(node,header,ignoreNav){
    node=originalNode(node);
    var home=!!homeFoundedSection()&&(node.matches('[id^="gc_auto_frame_home_"],.gc_auto_frame_footer'));
    var homeNav=home&&!ignoreNav&&window.hexHomeAnchorNav;
    var navHeight=homeNav?homeNav.fixedHeight():0;
    var base=header+navHeight+(home?16:0);
    var edge=node.matches('.hex-bg-range,.hex-overlap-shaped-front,.hex-home-overlap-front.hex-bg-round-top,.hex-overlap-round-front.hex-bg-round-top')?node:node.querySelector('.hex-bg-range');
    if(!edge)return base;
    var value=getComputedStyle(edge).getPropertyValue('--hex-bg-upper-depth').trim();
    if(!value)return base;
    var key=value+'|'+window.innerWidth+'|'+window.hexViewportHeight();
    var cached=landingDepthCache.get(edge),depth;
    if(cached&&cached.key===key){depth=cached.depth;}
    else{
      var probe=document.createElement('div');
      probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:0;';
      probe.style.height=value;edge.appendChild(probe);
      depth=probe.getBoundingClientRect().height;probe.remove();
      landingDepthCache.set(edge,{key:key,depth:depth});
    }
    return depth>0?header+navHeight+depth+16:base;
  }
  window.hexOverlapAnchor={
    cancelSnap:function(){cancelSnap(true);},
    refreshLayout:function(){measure();},
    clearWheelGesture:function(){
      if(snapActive)return;
      clearTimeout(snapTimer);snapTimer=0;
      snapPending=false;snapGesture=null;
      homeWheelConsumed=false;homeWheelLast=0;homeWheelDirection=0;
    },
    shapeClearance:function(target){
      // 内側のCMS枠だけで探索を終えず、固定されるセクションまで確認する。
      var section=target.closest('.hex-bg-range');
      if(!section){
        for(var parent=target.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
          if(parent.querySelector('.hex-bg-range')){section=parent;break;}
          if(parent.matches('.hex-rise-sticky,.content_body'))break;
        }
      }
      return section?Math.max(0,sectionLandingOffset(section,0,true)-16):0;
    }
  };
  function sectionCoverColor(node){
    if(node.classList.contains('hex-home-has-bg-range')){
      return getComputedStyle(node).getPropertyValue('--hex-home-range-end-bg').trim()||'#fff';
    }
    // トップの背景指定を、CMSの外側に残る白い背景より優先する。
    if(node.classList.contains('hex-home-bg-gray'))return getComputedStyle(node).getPropertyValue('--hex-home-section-bg').trim()||'#f7f1e1';
    if(node.classList.contains('hex-home-bg-white'))return getComputedStyle(node).getPropertyValue('--hex-home-section-bg').trim()||'#fff';
    var candidates=Array.from(node.querySelectorAll('.hex-bg-range,.background_color,.gc_auto_frame_spotitem_basewidth')).concat([node]);
    for(var i=0;i<candidates.length;i++){
      var style=getComputedStyle(candidates[i]);
      var color=candidates[i].matches('.hex-bg-range')
        ?style.getPropertyValue('--hex-bg-range-color').trim()||style.backgroundColor:style.backgroundColor;
      if(color&&color!=='transparent'&&color!=='rgba(0, 0, 0, 0)')return color;
    }
    return '#fff';
  }
  function sectionEndColor(node){
    var ranges=Array.from(node.querySelectorAll('.hex-bg-range')).filter(function(range){
      return getComputedStyle(range).display!=='none'&&range.getBoundingClientRect().height>0;
    });
    var spacers=Array.from(node.querySelectorAll('.hex-overlap-spacer')).filter(function(spacer){
      return getComputedStyle(spacer).display!=='none'&&spacer.getBoundingClientRect().height>0;
    });
    var spacer=spacers.length?spacers[spacers.length-1]:null;
    var range=spacer&&spacer.closest('.hex-bg-range');
    var color=sectionCoverColor(range||(ranges.length?ranges[ranges.length-1]:node));
    if(spacer){
      // HTML/CSSで明示された色は尊重。自動補完した値は毎回の取得元にしない。
      var specified=getComputedStyle(spacer).getPropertyValue('--hex-overlap-spacer-bg').trim();
      if(!spacer._hexOverlapSpacerAutoColor&&specified&&specified!=='transparent'){
        var painted=getComputedStyle(spacer,'::before').backgroundColor;
        if(painted&&painted!=='transparent'&&painted!=='rgba(0, 0, 0, 0)')color=painted;
      }else{
        spacer._hexOverlapSpacerAutoColor=true;
        if(spacer.style.getPropertyValue('--hex-overlap-spacer-bg')!==color){
          spacer.style.setProperty('--hex-overlap-spacer-bg',color);
        }
      }
    }
    return color;
  }
  function geometry(top,height,start,end,header){
    // 短いセクションはヘッダー直下まで流す。長いセクションの負のtopは維持する。
    start=Math.max(0,start,top-header);
    var duration=Math.max(0,end-start);
    return {top:top-start,height:height+duration,tail:duration,start:start};
  }
  function syncHomeShapeBackgrounds(){
    var founded=homeFoundedSection();
    if(!founded)return;
    var sections=[founded].concat(homeOverlapSections());
    sections.forEach(function(section,index){
      var previousRange=null;
      section.querySelectorAll('.hex-home-bg-range').forEach(function(range){
        var fill=range.querySelector(':scope > .hex-home-shape-fill');
        var back=previousRange||(index?sections[index-1]:null);
        // オーバーラップ中は背面の実コンテンツを見せ、通常配置だけ色で補完する。
        var needed=back&&range.classList.contains('hex-bg-decoration-start')&&
          (previousRange||!isHomeOverlapTarget(section));
        if(needed){
          if(!fill){
            fill=document.createElement('div');
            fill.className='hex-home-shape-fill hex-motion-auto-off';
            fill.setAttribute('aria-hidden','true');
            range.insertBefore(fill,range.firstChild);
          }
          fill.style.backgroundColor=previousRange?sectionCoverColor(back):sectionEndColor(back);
        }else if(fill){fill.remove();}
        previousRange=range;
      });
    });
  }
  function syncOverlapCorners(entry){
    var front=entry.front;
    // 全トップ境界と下層の問い合わせ・フッターに共通の補完を適用。
    if(!front.matches('.hex-bg-round-top')||
      !front.matches('.hex-home-overlap-front,.hex-overlap-round-front'))return;
    var fill=front._hexOverlapCornerFill;
    if(!fill){
      fill=document.createElement('div');fill.className='hex-overlap-corner-fill';
      fill.setAttribute('aria-hidden','true');front.insertBefore(fill,front.firstChild);
      front._hexOverlapCornerFill=fill;
    }
    var back=originalNode(entry.back);
    if(front.matches('.gc_auto_frame_footer,.hex-footer-frame')||front.querySelector('.gc_auto_frame_footer')){
      // 施工エリアの移動元が間に残っていても、実際の問い合わせ枠を参照する。
      var contacts=entries.map(function(other){return originalNode(other.front);}).filter(function(node){
        return node!==front&&!node.contains(front)&&
          (node.matches('.hex-contact-section')||node.querySelector('.hex-contact-section'))&&
          !!(node.compareDocumentPosition(front)&4)&&
          getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().height>0;
      }).sort(function(a,b){return a.compareDocumentPosition(b)&4?-1:1;});
      if(contacts.length)back=contacts[contacts.length-1];
    }
    var color=sectionEndColor(back);
    fill.style.backgroundColor=color;
    /* 角丸の外側には直前範囲の画像も補完する。単色で画像を消さない。 */
    var owners=Array.from(back.querySelectorAll('.hex-bg-has-patterns,.hex-bg-spacer-patterns'));
    if(back.matches('.hex-bg-has-patterns,.hex-bg-spacer-patterns'))owners.unshift(back);
    var owner=owners.filter(function(node){
      return getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().height>0;
    }).pop();
    // 最後の範囲に画像がなければ、その前の画像を誤って延長しない。
    var endings=Array.from(back.querySelectorAll('.hex-bg-range,.hex-overlap-spacer')).filter(function(node){
      return getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().height>0;
    });
    if(endings.length){
      var last=endings[endings.length-1];
      var lastOwner=last.matches('.hex-bg-has-patterns,.hex-bg-spacer-patterns')?last:last.closest('.hex-bg-has-patterns');
      if(!lastOwner)owner=null;else owner=lastOwner;
    }
    var image=owner&&getComputedStyle(owner).getPropertyValue('--hex-bg-patterns-image').trim();
    var layer=fill.querySelector('.hex-bg-patterns-layer');
    if(!image){
      if(layer)layer.remove();fill._hexCornerImageSource=null;
      return;
    }
    if(!layer){
      layer=document.createElement('span');layer.className='hex-bg-patterns-layer';
      var ink=document.createElement('span');ink.className='hex-bg-patterns-ink';
      layer.appendChild(ink);fill.appendChild(layer);
    }
    layer.classList.toggle('hex-bg-texture-layer',owner.classList.contains('hex-bg-image-textures'));
    var ownerStyle=getComputedStyle(owner);
    ['image','color','size','opacity'].forEach(function(name){
      var property='--hex-bg-patterns-'+name;
      fill.style.setProperty(property,ownerStyle.getPropertyValue(property).trim());
    });
    window.hexPrepareFixedBackgroundLayer(layer);
  }
  window.hexSyncOverlapCornerImages=function(){
    syncHomeShapeBackgrounds();
    entries.forEach(syncOverlapCorners);
    if(window.hexPrepareFixedBackgroundImages)window.hexPrepareFixedBackgroundImages();
  };
  function createItem(node){
    var runway=document.createElement('div'),sticky=document.createElement('div'),veil=document.createElement('div');
    runway.className='hex-rise-runway';sticky.className='hex-rise-sticky';veil.className='hex-rise-veil';
    if(homeFoundedSection()){
      runway.style.overflowAnchor='none';
      runway.classList.add('hex-rise-home-runway');
    }
    veil.setAttribute('aria-hidden','true');
    node.parentNode.insertBefore(runway,node);
    runway.appendChild(sticky);sticky.appendChild(node);sticky.appendChild(veil);
    // トップも共通の背景色幕を使用。ぼかしは併用しない。
    veil.style.backdropFilter='none';veil.style.webkitBackdropFilter='none';veil.style.filter='none';
    var item={node:node,runway:runway,sticky:sticky,veil:veil,start:0,opacity:-1};
    runway._hexRiseItem=item;
    prepareFlow(runway);if(sizeObserver)sizeObserver.observe(sticky);return item;
  }
  function updateVeils(){
    var scroll=scrollPosition(),disabled=reduced&&reduced.matches;
    var updates=managed.map(function(item){
      // JSで変えるのは白い幕の濃度だけ。固定位置・translateはスクロール中に更新しない。
      // sticky設定後の実表示位置に同期。自然座標との差で開始が遅れるのを防ぐ。
      var progress;
      if(item.fadeFront){
        var frontTop=item.fadeFront.getBoundingClientRect().top;
        progress=(window.hexViewportHeight()-frontTop)/Math.max(1,window.hexViewportHeight()-item.fadeOffset);
      }else{
        progress=(scroll-item.start)/Math.max(1,item.fadeEnd-item.start);
      }
      progress=Math.max(0,Math.min(1,progress));
      var opacity=disabled||item.stackHold?0:Math.round(progress*1000)/1000;
      return {item:item,opacity:opacity};
    });
    // 座標の読み取りを全て終えてから描画を更新する。
    updates.forEach(function(record){
      var item=record.item,opacity=record.opacity;
      if(item.opacity!==opacity){item.opacity=opacity;item.veil.style.opacity=String(opacity);}
    });
  }
  var veilFrame=0;
  function queueVeils(){
    if(veilFrame)return;
    veilFrame=requestAnimationFrame(function(){veilFrame=0;updateVeils();});
  }
  function homeAnchorArchPanel(entry){
    return null;
  }
  function homeEntryStart(entry,scroll){
    var stack=entry.stack&&cardStackRange(entry,scroll);
    var panel=homeAnchorArchPanel(entry);
    var start=stack?stack.start:
      (panel||entry.marker).getBoundingClientRect().top+scroll-window.hexViewportHeight();
    // Hand off only after the preceding section's own card sequence completes.
    var back=originalNode(entry.back);
    if(back&&back.classList.contains('hex-card-stack-section')){
      var preceding=cardStackRange({front:back},scroll);
      if(preceding)start=Math.max(start,preceding.end);
    }
    return start;
  }
  function homeAnchorRevealRange(entry,scroll,maximumScroll){
    if(window.innerWidth<=768)return null;
    var panel=homeAnchorArchPanel(entry);
    if(!panel||panel.classList.contains('is-hero-anchor'))return null;
    var box=panel.getBoundingClientRect();
    return {from:Math.max(0,Math.min(maximumScroll,box.top+scroll-window.hexViewportHeight())),
      to:Math.max(0,Math.min(maximumScroll,box.bottom+scroll-window.hexViewportHeight())),home:true};
  }
  function homeSnapRange(entry,scroll,header,maximumScroll){
    if(window.innerWidth<=768||!entry.home||!isHomeOverlapTarget(entry.front))return null;
    // stickyを自然な配置へ戻してから、次の天端一つで両方の停止点を決める。
    // 距離は最大でも画面高さ−ヘッダー。離れたセクションへ飛ばない。
    var boundary=entry.marker.getBoundingClientRect().top+scroll;
    return {from:Math.max(0,Math.min(maximumScroll,boundary-window.hexViewportHeight())),
      to:Math.max(0,Math.min(maximumScroll,boundary-sectionLandingOffset(entry.front,header))),home:true};
  }
  function welcomeAnchorEntranceRange(scroll,maximumScroll){
    if(window.innerWidth<=768)return null;
    var panel=window.hexHomeAnchorNav&&window.hexHomeAnchorNav.panel;
    if(!panel||panel.classList.contains('is-hero-anchor'))return null;
    var box=panel.getBoundingClientRect();
    if(box.height<=0)return null;
    var viewport=window.hexViewportHeight();
    var from=Math.max(0,Math.min(maximumScroll,box.top+scroll-viewport));
    var to=Math.max(0,Math.min(maximumScroll,box.bottom+scroll-viewport));
    return to-from>24?{from:from,to:to,home:true,welcomeAnchor:true,welcomeAnchorEntrance:true}:null;
  }
  function welcomeAnchorSnapRange(scroll,header,maximumScroll){
    if(window.innerWidth<=768)return null;
    var panel=window.hexHomeAnchorNav&&window.hexHomeAnchorNav.panel;
    if(!panel||panel.classList.contains('is-hero-anchor'))return null;
    var box=panel.getBoundingClientRect();
    if(box.height<=0)return null;
    var viewport=window.hexViewportHeight();
    var bottom=hexAnchorVisualBottom(panel)+scroll;
    var from=Math.max(0,Math.min(maximumScroll,bottom-viewport));
    var to=Math.max(0,Math.min(maximumScroll,bottom-header));
    return to-from>24?{from:from,to:to,home:true,welcomeAnchor:true}:null;
  }
  function refreshHomeSnapRanges(){
    if(!homeFoundedSection())return;
    /* トップページはオーバーラップ区間・ナビ区間とも自動着地を行わない。 */
    snapRanges=[];
  }
  function measure(){
    measureFrame=0;
    if(hexDeferHomeContent('overlap-measure',queueMeasure))return;
    scanHashtagOverlaps();
    if(homeFoundedSection())scanHome();
    scanCardStackOverlaps();
    syncHomeShapeBackgrounds();
    var scroll=scrollPosition();
    entries.forEach(function(entry){entry.start=homeEntryStart(entry,scroll);});
    entries.sort(function(a,b){return a.start-b.start;});
    entries.forEach(function(entry){
      var blocks=[];
      function collect(input){
        var node=originalNode(input);
        // Inner scenes/cards own their pin. The whole section may still become
        // the back layer of the NEXT overlap, after its card sequence has ended.
        if(node.closest('.hex-card-stack-scene'))return;
        if(node.contains(entry.marker))return;
        if(entries.some(function(other){return node.contains(other.marker);})){
          Array.from(node.children).forEach(collect);return;
        }
        if(node.matches('script,style,link,template,.hex-rise-start,.hex-rise-veil,.background_color,header,.bg_headermenu')||node.querySelector('.hex-page-hero,header,.bg_headermenu'))return;
        var style=getComputedStyle(node);
        if(style.display==='none'||node.getBoundingClientRect().height<=0)return;
        if(blocks.indexOf(node)===-1)blocks.push(node);
      }
      previousContents(entry).forEach(collect);entry.blocks=blocks;
    });
    var candidates=[];
    entries.forEach(function(entry){entry.blocks.forEach(function(node){if(candidates.indexOf(node)===-1)candidates.push(node);});});
    candidates=candidates.filter(function(node){return !candidates.some(function(parent){return parent!==node&&parent.contains(node);});});
    // 対象から外れた背面コンテンツは、sticky用の枠も解除して通常配置へ戻す。
    managed=managed.filter(function(item){
      if(candidates.indexOf(item.node)!==-1)return true;
      if(sizeObserver)sizeObserver.unobserve(item.sticky);
      // タブ初期化などで本文が既に別の親へ移動した場合は、その配置を維持する。
      if(item.node.parentNode===item.sticky&&item.runway.parentNode){
        item.runway.parentNode.insertBefore(item.node,item.runway);
      }
      item.runway.remove();return false;
    });
    candidates.forEach(function(node){if(!managed.some(function(item){return item.node===node;}))managed.push(createItem(node));});
    // まず伸長分を除いた元の高さへ戻し、自然な文書座標で計測する。
    managed.forEach(function(item){item.runway.style.height='auto';item.runway.style.marginBottom='0px';item.sticky.style.position='relative';item.sticky.style.top='auto';});
    // マーカーは固定対象に含めない。ラッパー追加後の余白もここで取り込む。
    entries.forEach(function(entry){entry.start=homeEntryStart(entry,scroll);});
    entries.sort(function(a,b){return a.start-b.start;});
    var header=fixedHeaderHeight();
    snapHeaderHeight=header;
    entries.forEach(syncOverlapCorners);
    var documentBottom=Math.max(document.documentElement.scrollHeight,document.body.scrollHeight);
    var maximumScroll=Math.max(0,documentBottom-window.hexViewportHeight());
    /* オーバーラップの固定・フェードは維持し、自動着地の登録だけ外す。
       下層ページのタイトル内アンカーナビのスナップは従来どおり残す。 */
    snapRanges=[];
    // 下層ページ先頭は通常スクロールとし、タイトルと次セクションの自動着地を作らない。
    snapRanges=snapRanges.filter(function(range){return range.to-range.from>24;})
      .sort(function(a,b){return a.from-b.from||a.to-b.to;});
    var layouts=managed.map(function(item){
      var relevant=entries.filter(function(entry){return entry.blocks.indexOf(item.node)!==-1;});
      if(!relevant.length)return null;
      var start=relevant[0].start,end=relevant[relevant.length-1].marker.getBoundingClientRect().top+scroll;
      var stackEntry=relevant.find(function(entry){return entry.stack;});
      var stack=stackEntry&&cardStackRange(stackEntry,scroll);
      if(stack){start=Math.max(start,stack.start);end=Math.max(start,stack.end);}
      item.stackHold=!!stack&&!stack.entrance;
      var top=item.runway.getBoundingClientRect().top+scroll,height=item.sticky.getBoundingClientRect().height;
      var g=geometry(top,height,start,end,sectionLandingOffset(item.node,header));
      item.fadeEnd=relevant[0].marker.getBoundingClientRect().top+scroll-sectionLandingOffset(relevant[0].front,header);
      item.fadeFront=originalNode(relevant[0].front);
      item.fadeOffset=sectionLandingOffset(relevant[0].front,header);
      item.veil.style.backgroundColor=sectionEndColor(item.node);
      // 最後のセクションが短い場合も、runwayがページ末尾を押し広げない。
      g.tail=Math.min(g.tail,Math.max(0,documentBottom-top-height));g.height=height+g.tail;
      return {item:item,layout:g};
    });
    layouts.forEach(function(record){
      if(!record)return;
      var item=record.item,g=record.layout;item.start=g.start;
      // runwayの伸長分を負の余白で相殺。ページの高さと次の開始位置を維持する。
      item.runway.style.height=g.height+'px';item.runway.style.marginBottom=-g.tail+'px';
      item.sticky.style.position='';item.sticky.style.top=g.top+'px';
    });
    // 自然な配置での一時計測値を、固定枠を設定した後の実座標へ更新する。
    refreshHomeSnapRanges();
    if(window.hexSyncHatchingVeils)window.hexSyncHatchingVeils();
    if(window.hexPrepareFixedBackgroundImages)window.hexPrepareFixedBackgroundImages();
    updateVeils();
    if(window.hexHomeAnchorNav)document.dispatchEvent(new Event('hex:home-overlap-measured'));
  }
  function queueMeasure(){
    if(hexDeferHomeContent('overlap-measure',queueMeasure))return;
    clearTimeout(measureTimer);
    var delay=lastScrollTime?Math.max(0,180-(Date.now()-lastScrollTime)):0;
    if(delay){measureTimer=setTimeout(queueMeasure,delay);return;}
    if(!measureFrame)measureFrame=requestAnimationFrame(measure);
  }
  function applySharedOverlapShape(front){
    var contact=front.id===HOME_SECTIONS.CONTACT||front.matches('.hex-contact-section')||front.querySelector('.hex-contact-section');
    if(!contact)return false;
    var surface=sectionCoverColor(front);
    front.classList.remove('hex-bg-round-top','hex-bg-curve-top','hex-bg-wave-small','hex-overlap-flat-front');
    front.classList.add('hex-overlap-shaped-front','hex-bg-curve-top');
    front.dataset.bgVehicle='random';
    front.style.setProperty('--hex-overlap-surface',surface);
    if(front._hexOverlapCornerFill){front._hexOverlapCornerFill.remove();delete front._hexOverlapCornerFill;}
    return true;
  }
  function scanSharedRoundSections(){
    var fronts=[];
    document.querySelectorAll('.hex-contact-section').forEach(function(content){
      var front=content.closest('.hex-bg-range');
      if(!front){
        for(var parent=content.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
          if(parent.matches('[id^="gc_auto_frame_"],.content')){front=parent;}
          if(parent.matches('.content_body,.gc_auto_body'))break;
        }
      }
      if(front&&fronts.indexOf(front)===-1)fronts.push(front);
    });
    fronts.forEach(function(front){
      front.classList.add('hex-overlap-round-front');
      if(!applySharedOverlapShape(front))front.classList.add('hex-bg-round-top');
      if(entries.some(function(entry){return entry.front===front;}))return;
      var existing=front.querySelector('.hex-rise-start');
      if(existing&&!existing._hexRiseEntry)return;
      var boundary=front,back=sectionSibling(boundary,'previousElementSibling');
      while(!back&&boundary.parentElement&&boundary.parentElement!==document.body){
        boundary=boundary.parentElement;back=sectionSibling(boundary,'previousElementSibling');
      }
      if(!back||back===front||back.contains(front))return;
      var marker=document.createElement('div');marker.className='hex-rise-start';
      marker.setAttribute('aria-hidden','true');front.parentNode.insertBefore(marker,front);
      var entry={marker:marker,back:back,front:front,blocks:[],start:0};
      marker._hexRiseEntry=entry;entries.push(entry);
      prepareFlow(front);prepareFlow(back);raiseFollowing(entry);
      if(sizeObserver)sizeObserver.observe(front);
    });
  }
  function raiseHashtagOverlap(entry){
    prepareFlow(entry.front);prepareFlow(entry.back);raiseFollowing(entry);
    /* 帯自身のz-indexだけでは親のstacking contextを越えられない。
       前セクションと共通の祖先に着くまで、下層ページのCMS枠も前面へ。 */
    for(var branch=entry.front;branch&&branch!==document.body&&
      !branch.contains(entry.back);branch=branch.parentElement){
      if(getComputedStyle(branch).position==='fixed')break;
      branch.classList.add('hex-hashtag-overlap-layer');
    }
  }
  function previousHashtagSection(section){
    var item=managed.find(function(record){return record.node===section;});
    for(var branch=item?item.runway:section;branch&&branch!==document.body;branch=branch.parentElement){
      for(var node=branch.previousElementSibling;node;node=node.previousElementSibling){
        var content=originalNode(node);
        if(content.matches('script,style,link,template,.hex-rise-start,.hex-rise-veil,.background_color,.hex-bg-start,.hex-bg-end,.hex-hashtag-source,.hex-overlap-spacer'))continue;
        var style=getComputedStyle(content);
        // A hero transition may hide WELCOME before its layout is finalized.
        if(style.display==='none'||style.position==='fixed'||content.getBoundingClientRect().height<=0)continue;
        return content;
      }
    }
    return null;
  }
  function cardStackRange(entry,scroll){
    var scene=entry.front.querySelector('.hex-card-stack-scene');
    var runway=scene&&scene.parentElement;
    if(!scene||!runway)return null;
    var top=parseFloat(scene.style.top)||0;
    var cardStart=runway.getBoundingClientRect().top+scroll-top;
    // Preserve the configured SP entrance overlap before the card hold begins.
    var entrance=window.innerWidth<=768&&(
      (entry.home&&isHomeOverlapTarget(entry.front))||entry.hashtag||entry.stackEntrance
    );
    var start=entrance?Math.min(cardStart,
      entry.marker.getBoundingClientRect().top+scroll-window.hexViewportHeight()):cardStart;
    return {start:start,end:cardStart+Math.max(0,runway.offsetHeight-scene.offsetHeight),entrance:!!entrance};
  }
  function scanCardStackOverlaps(){
    entries=entries.filter(function(entry){
      if(!entry.stack||entry.front.classList.contains('hex-card-stack-section'))return true;
      delete entry.stack;
      if(entry.home||entry.hashtag)return true;
      entry.marker.remove();
      return false;
    });
    document.querySelectorAll('.hex-card-stack-section').forEach(function(front){
      var back=previousHashtagSection(front);
      if(!back||back.contains(front))return;
      var existing=entries.find(function(entry){return entry.front===front;});
      if(existing){existing.stack=true;existing.back=back;return;}
      var marker=document.createElement('div');marker.className='hex-rise-start';
      marker.setAttribute('aria-hidden','true');front.parentNode.insertBefore(marker,front);
      var entry={marker:marker,front:front,back:back,stack:true,blocks:[],start:0};
      marker._hexRiseEntry=entry;entries.push(entry);
      prepareFlow(front);prepareFlow(back);raiseFollowing(entry);
      if(sizeObserver){sizeObserver.observe(front);sizeObserver.observe(back);}
    });
  }
  function scanHashtagOverlaps(){
    document.querySelectorAll('.hex-hashtag-banner.hex-hashtag-overlap').forEach(function(band){
      var front=band;
      var back=band._hexHashtagOverlapBack&&band._hexHashtagOverlapBack();
      // On SP, use the containing section and its preceding content, not an
      // internal CMS text wrapper. This also works outside the ABOUT section.
      if(window.innerWidth<=768){
        var section=band.closest('.gc_auto_frame_background[id^="gc_auto_frame_"],.gc_auto_frame_footer')||
          band.closest('section,.hex-bg-range');
        if(section){front=section;back=previousHashtagSection(section);}
      }
      if(!back)return;
      back=originalNode(back);
      if(back===front||back.contains(front))return;
      var existing=entries.find(function(entry){return entry.band===band||entry.front===band||(entry.hashtag&&entry.front===front);});
      var frontItem=managed.find(function(item){return item.node===front;});
      var boundary=frontItem?frontItem.runway:front;
      if(existing){
        existing.band=band;existing.front=front;existing.back=back;
        if(existing.marker.nextSibling!==boundary){
          boundary.parentNode.insertBefore(existing.marker,boundary);
        }
        if(sizeObserver){sizeObserver.observe(front);sizeObserver.observe(back);}
        raiseHashtagOverlap(existing);return;
      }
      var marker=document.createElement('div');
      marker.className='hex-rise-start';marker.setAttribute('aria-hidden','true');
      boundary.parentNode.insertBefore(marker,boundary);
      var entry={marker:marker,back:back,front:front,band:band,blocks:[],start:0,hashtag:true};
      marker._hexRiseEntry=entry;entries.push(entry);
      raiseHashtagOverlap(entry);
      if(sizeObserver){sizeObserver.observe(front);sizeObserver.observe(back);}
    });
  }
  function scan(){
    if(hexDeferHomeContent('overlap-scan',scan))return;
    scanHashtagOverlaps();
    if(homeFoundedSection()){
      // stickyの再計測で、ブラウザのアンカー補正が遠方へ移動させるのを防ぐ。
      document.documentElement.style.overflowAnchor='none';
      // 手動マーカーの配置にかかわらず、トップの独自演出を巻き込まない。
      document.querySelectorAll('.hex-rise-start').forEach(function(marker){
        marker.textContent='';marker.setAttribute('aria-hidden','true');
      });
      scanHome();scanCardStackOverlaps();queueMeasure();return;
    }
    scanSharedRoundSections();
    scanCardStackOverlaps();
    document.querySelectorAll('.hex-rise-start').forEach(function(marker){
      marker.textContent='';marker.setAttribute('aria-hidden','true');
      if(marker._hexRiseEntry)return;
      var sections=pair(marker);if(!sections)return;
      var entry={marker:marker,back:sections.back,front:sections.front,blocks:[],start:0};
      marker._hexRiseEntry=entry;entries.push(entry);
      prepareFlow(entry.front);prepareFlow(entry.back);raiseFollowing(entry);
    });
    queueMeasure();
  }
  document.addEventListener('hex:hashtag-ready',scan);
  document.addEventListener('hex:card-slider-mode-changed',scan);
  hexReady(scan);hexLoad(scan);
  hexReady(function(){
    window.addEventListener('scroll',function(){
      lastScrollTime=Date.now();queueVeils();
      updateSnapInputLock();
      // 指を離した後の慣性が止まってから着地。指で動かしている間は介入しない。
      // PCの待機はホイール入力から数え、Lenisの慣性で延長し続けない。
      if((!snapGesture||!snapGesture.touching)&&!(snapGesture&&snapGesture.kind==='wheel'&&snapPending))scheduleSnap();
    },{passive:true});
    window.addEventListener('scrollend',function(){
      if(snapGesture&&snapGesture.kind==='wheel'&&snapPending)return;
      settleSnap();
    },{passive:true});
    window.addEventListener('wheel',onSnapWheel,{passive:false,capture:true});
    window.addEventListener('touchstart',onSnapTouchStart,{passive:true,capture:true});
    window.addEventListener('touchmove',onSnapTouchMove,{passive:false,capture:true});
    window.addEventListener('touchend',onSnapTouchEnd,{passive:true,capture:true});
    window.addEventListener('touchcancel',function(){
      snapBlockedTouch=false;if(!snapActive)cancelSnap(false);
    },{passive:true,capture:true});
    window.addEventListener('pointerdown',function(){if(!snapInputLocked)cancelSnap(true);},{passive:true,capture:true});
    window.addEventListener('keydown',function(event){
      if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].indexOf(event.key)!==-1){
        if(snapInputLocked){event.preventDefault();return;}
        cancelSnap(true);
      }
    },{capture:true});
    window.addEventListener('pagehide',function(){cancelSnap(false);});
    if(reduced&&reduced.addEventListener)reduced.addEventListener('change',function(){cancelSnap(true);});
    document.addEventListener('hex:home-anchor-ready',function(event){
      if(sizeObserver&&event.detail&&event.detail.panel)sizeObserver.observe(event.detail.panel);
      queueMeasure();
    });
    document.addEventListener('hex:welcome-exit-ready',queueMeasure);
    document.addEventListener('hex:hero-layout-updated',queueMeasure);
    window.addEventListener('hex:viewport-resize',queueMeasure,{passive:true});
    if(window.visualViewport)window.addEventListener('hex:viewport-resize',queueMeasure,{passive:true});
    new MutationObserver(function(records){
      if(records.some(function(record){return Array.from(record.addedNodes).some(function(node){
        // 自分が作ったラッパーと移動したコンテンツによる再登録は無視。
        return node.nodeType===1&&!node.closest('.hex-rise-runway')&&(node.matches('.hex-bg-range,.hex-rise-start')||node.querySelector('.hex-bg-range,.hex-rise-start'));
      });}))scan();
    }).observe(document.body,{childList:true,subtree:true});
    if(window.ResizeObserver){
      sizeObserver=new ResizeObserver(queueMeasure);
      if(homeFoundedSection()){
        entries.forEach(function(entry){
          sizeObserver.observe(entry.front);
          if(entry.hashtag)sizeObserver.observe(entry.back);
        });
      }else{
        document.querySelectorAll('.content_body').forEach(function(node){sizeObserver.observe(node);});
      }
      document.querySelectorAll('.pagetitle_type.pagetitle_type4.hex-page-hero').forEach(function(node){sizeObserver.observe(node);});
      managed.forEach(function(item){sizeObserver.observe(item.sticky);});
    }
  });
  if(document.fonts)document.fonts.ready.then(queueMeasure);
  if(reduced&&reduced.addEventListener)reduced.addEventListener('change',queueMeasure);
})();


/* 共通背景画像：初期化・再配置時だけ切り抜き面を準備。スクロール監視は不要。 */
hexReady(function(){
  var prepare=window.hexPrepareFixedBackgroundImages;
  window.addEventListener('hex:viewport-resize',prepare,{passive:true});
  window.addEventListener('load',prepare,{once:true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(prepare);
  prepare();
});


/* 曲線沿いの装飾イラスト。背景・本文・stickyの座標は変更しない。 */
hexReady(function(){
  'use strict';
  var ownScripts=Array.from(document.scripts);
  var own=ownScripts.find(function(script){return /\/js\/hex(?:\([^/]*\))?\.js(?:[?#]|$)/.test(script.src);});
  var base=HEX_IS_PRODUCTION?'https://hokuriku-ex.github.io/hex-ui/':'https://hokuriku-ex.github.io/hex-ui-dev/';
  if(own&&own.src){try{base=new URL('../',own.src).href;}catch(error){}}
  var root=new URL('images/construction-vehicles/',base).href;
  var cache=Object.create(null),catalog=null,bag=[],lastRandom=null;
  var runners=[],frame=0,lastTime=0,layoutFrame=0;
  var reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function shuffle(values){
    var result=values.slice();
    for(var i=result.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),temp=result[i];result[i]=result[j];result[j]=temp;}
    return result;
  }
  function validFile(file){return /^(?:0[1-9]|[12][0-9]|30)\.webp$/.test(file);}
  function load(file){
    if(cache[file])return cache[file];
    cache[file]=new Promise(function(resolve){
      var img=new Image(),done=false;
      var timer=setTimeout(function(){finish(null);},5000);
      function finish(asset){if(done)return;done=true;clearTimeout(timer);img.onload=null;img.onerror=null;resolve(asset);}
      img.crossOrigin='anonymous';
      img.onload=function(){
        function ready(){
          if(done)return;
          var w=img.naturalWidth,h=img.naturalHeight;
          if(!w||!h){finish(null);return;}
          var bounds={x:0,y:0,w:w,h:h};
          // 画像自体は変更せず、透明な外余白だけを表示枠から取り除く。
          try{
            var canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
            var context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(img,0,0);
            var pixels=context.getImageData(0,0,w,h).data,minX=w,minY=h,maxX=-1,maxY=-1;
            for(var y=0;y<h;y++)for(var x=0;x<w;x++){
              if(pixels[(y*w+x)*4+3]<=8)continue;
              minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
            }
            if(maxX<0){finish(null);return;}
            bounds={x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1};
          }catch(error){}
          finish({file:file,url:root+file,width:w,height:h,bounds:bounds});
        }
        if(img.decode)img.decode().then(ready,function(){finish(null);});else ready();
      };
      img.onerror=function(){finish(null);};img.src=root+file;
    });
    return cache[file];
  }
  function assets(){
    if(!catalog)catalog=Promise.all(Array.from({length:30},function(_,i){return load(String(i+1).padStart(2,'0')+'.webp');}))
      .then(function(values){return values.filter(Boolean);});
    return catalog;
  }
  function drawAsset(available){
    if(!available.length)return null;
    if(!bag.length){
      bag=shuffle(available);
      if(bag.length>1&&bag[bag.length-1].file===lastRandom){
        var first=bag[0];bag[0]=bag[bag.length-1];bag[bag.length-1]=first;
      }
    }
    var selected=bag.pop();lastRandom=selected.file;return selected;
  }
  function resolveLength(owner,value){
    if(!value)return 0;
    var probe=document.createElement('span');
    probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;height:0;';
    probe.style.width=value;owner.appendChild(probe);
    var length=probe.getBoundingClientRect().width;probe.remove();return length;
  }
  function cubic(a,b,c,d,t){var s=1-t;return s*s*s*a+3*s*s*t*b+3*s*t*t*c+t*t*t*d;}
  function waveY(u){
    var curves=[[50,22.386,0,0],[0,0,22.386,50],[50,77.614,100,100],[100,100,77.614,50]];
    var segment=Math.min(3,Math.floor(u*4)),t=u*4-segment;
    return cubic.apply(null,curves[segment].concat([t]))/100;
  }
  function ground(runner,x){
    var w=runner.width,d=runner.depth,u=x/w;
    // アーチは画面外にも曲線を延長し、出入りの途中で水平へ戻さない。
    if(runner.kind==='curve')return d*Math.pow(2*u-1,2);
    if(runner.kind==='curve-bottom')return 4*d*u*(1-u);
    u=Math.max(0,Math.min(1,u));
    if(runner.kind==='wave'){
      var p=x/runner.period;p=p-Math.floor(p);
      if(runner.reverse)p=1-p;
      return d*waveY(p);
    }
    if(runner.kind==='round'){
      var edge=Math.min(x,w-x);
      return edge>=d?0:d-Math.sqrt(Math.max(0,d*d-Math.pow(d-Math.max(0,edge),2)));
    }
    if(runner.kind==='slant')return d*(runner.reverse?u:1-u)*.9;
    if(runner.kind==='triangle'){
      var v=x/runner.period;v=v-Math.floor(v);
      return d*(v<.25?.425-1.7*v:v<.75?1.7*(v-.25):.85-1.7*(v-.75));
    }
    return 0;
  }
  function layout(runner){
    var pseudo=getComputedStyle(runner.surface,'::before');
    var style=getComputedStyle(runner.host),classes=runner.host.classList;
    var width=parseFloat(pseudo.width)||document.documentElement.clientWidth||window.innerWidth;
    runner.track.style.setProperty('--hex-vehicle-track-width',width+'px');
    runner.width=width;runner.kind='flat';runner.reverse=false;runner.period=width;
    if(runner.hero){runner.kind='curve';runner.depth=resolveLength(runner.host,'var(--hex-curve-depth)');}
    else{
      runner.depth=resolveLength(runner.host,'var(--hex-bg-upper-depth,0px)');
      if(classes.contains('hex-bg-decoration-start')||classes.contains('hex-overlap-shaped-front')){
        if(classes.contains('hex-bg-curve-top'))runner.kind='curve';
        else if(classes.contains('hex-bg-curve-bottom'))runner.kind='curve-bottom';
        else if(['hex-bg-wave-large','hex-bg-wave-large-left','hex-bg-wave-large-right','hex-bg-wave-medium','hex-bg-wave-small'].some(function(c){return classes.contains(c);})){runner.kind='wave';runner.reverse=classes.contains('hex-bg-wave-large-right');runner.period=resolveLength(runner.track,'var(--hex-wave-upper-width,100vw)')||width;}
        else if(classes.contains('hex-bg-round-top'))runner.kind='round';
        else if(classes.contains('hex-bg-slant-left')||classes.contains('hex-bg-slant-right')){runner.kind='slant';runner.reverse=classes.contains('hex-bg-slant-right');}
        else if(classes.contains('hex-bg-triangle-medium')||classes.contains('hex-bg-triangle-small')){runner.kind='triangle';runner.period=resolveLength(runner.track,'var(--hex-angular-upper-width,100vw)')||width;}
      }
    }
    runner.size=resolveLength(runner.host,'var(--hex-vehicle-width,128px)')||128;
    var speedValue=style.getPropertyValue('--hex-vehicle-speed').trim()||'3vw';
    // 単位なしは従来のpx/秒、vw等の長さ指定は画面幅に応じた移動量/秒。
    var speed=/^\d+(?:\.\d+)?$/.test(speedValue)?Number(speedValue):resolveLength(runner.host,speedValue);
    runner.speed=(Number.isFinite(speed)&&speed>0?speed:48)*(runner.random?2:1);
    runner.pad=runner.size*2;
    var top=parseFloat(pseudo.top)||0;
    if(runner.overlap){
      var hostBox=runner.host.getBoundingClientRect();
      var parentBox=runner.track.parentElement.getBoundingClientRect();
      top=hostBox.top-parentBox.top+runner.track.parentElement.scrollTop;
      runner.track.style.setProperty('--hex-vehicle-track-left',
        (hostBox.left-parentBox.left+hostBox.width/2)+'px');
    }
    runner.track.style.setProperty('--hex-vehicle-track-top',(top-runner.pad)+'px');
    runner.track.style.setProperty('--hex-vehicle-track-height',(runner.depth+runner.pad*2)+'px');
    // 初回は全体が見え、右端から少し進んだ位置で開始する。
    // 画像準備前の再計測にも追従。走行開始後の進み具合は維持する。
    if(!Number.isFinite(runner.x)||!runner.asset)runner.x=Math.max(runner.size*.5,width-runner.size);
    render(runner);
  }
  function setAsset(runner,asset){
    if(!asset)return;
    var b=asset.bounds;runner.asset=asset;
    runner.crop.style.aspectRatio=b.w+' / '+b.h;
    runner.img.style.width=(asset.width/b.w*100)+'%';
    runner.img.style.left=(-b.x/b.w*100)+'%';runner.img.style.top=(-b.y/b.h*100)+'%';
    runner.img.src=asset.url;runner.track.classList.add('is-ready');
  }
  function render(runner){
    if(!runner.asset||!runner.width)return;
    var x=runner.x,span=runner.size*.23;
    // 接地点の前後を結ぶ傾きへ、角度制限なしで追従する。
    var a=ground(runner,x-span),b=ground(runner,x+span);
    var angle=Math.atan2(b-a,span*2)*180/Math.PI;
    var y=runner.pad+(a+b)/2;
    runner.actor.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%) rotate('+angle+'deg)';
  }
  function running(){return !document.hidden&&!reduced.matches&&runners.some(function(r){return r.visible&&r.asset;});}
  function start(){if(!frame&&running()){lastTime=0;frame=requestAnimationFrame(tick);}}
  function tick(time){
    frame=0;if(!running())return;
    var delta=lastTime?Math.min(.05,(time-lastTime)/1000):0;lastTime=time;
    runners.forEach(function(runner){
      if(!runner.visible||!runner.asset)return;
      if(runner.hero&&(runner.host.classList.contains('is-hero-loading')||runner.host.classList.contains('is-hero-covered')))return;
      runner.x-=runner.speed*delta;
      if(runner.x < -runner.size){
        var selected=runner.random?drawAsset(runner.available):runner.available[0];
        setAsset(runner,selected);runner.x=runner.width+runner.size;
      }
      render(runner);
    });
    frame=requestAnimationFrame(tick);
  }
  var observer=window.IntersectionObserver?new IntersectionObserver(function(changes){
    changes.forEach(function(change){var runner=change.target._hexVehicleRunner;if(runner)runner.visible=change.isIntersecting;});start();
  },{rootMargin:'100px 0px'}):null;
  function attach(host,surface,value,hero){
    if(host._hexVehicleRunner||!(value==='random'||validFile(value)))return;
    var track=document.createElement('span');track.className='hex-vehicle-track';track.setAttribute('aria-hidden','true');
    track.setAttribute('data-hex-motion-auto','off');
    var actor=document.createElement('span');actor.className='hex-vehicle-actor';
    var crop=document.createElement('span');crop.className='hex-vehicle-crop';
    var img=document.createElement('img');img.alt='';img.decoding='async';img.draggable=false;
    var overlap=host.classList.contains('hex-overlap-shaped-front');
    var trackParent=overlap?host.parentElement:surface;
    if(overlap){
      if(getComputedStyle(trackParent).position==='static')trackParent.style.position='relative';
      track.classList.add('hex-contact-vehicle-track');
    }
    crop.appendChild(img);actor.appendChild(crop);track.appendChild(actor);trackParent.appendChild(track);
    var runner={host:host,surface:surface,track:track,actor:actor,crop:crop,img:img,hero:hero,overlap:overlap,random:value==='random',visible:!observer,x:NaN,available:[]};
    host._hexVehicleRunner=runner;track._hexVehicleRunner=runner;runners.push(runner);
    layout(runner);if(observer)observer.observe(track);
    (runner.random?assets():load(value).then(function(asset){return asset?[asset]:[];})).then(function(available){
      runner.available=available;
      if(!available.length){track.remove();return;}
      setAsset(runner,runner.random?drawAsset(available):available[0]);layout(runner);start();
    });
  }
  function scan(){
    document.querySelectorAll('.hex-bg-range[data-bg-vehicle]').forEach(function(host){attach(host,host,(host.dataset.bgVehicle||'').trim(),false);});
    document.querySelectorAll('.hex-overlap-shaped-front[data-bg-vehicle]').forEach(function(host){attach(host,host,(host.dataset.bgVehicle||'').trim(),false);});
    document.querySelectorAll('.pagetitle_type.pagetitle_type4.hex-page-hero.has-hero-nav').forEach(function(host){
      var surface=Array.from(host.children).find(function(child){return child.classList.contains('contents');});
      if(surface)attach(host,surface,'random',true);
    });
  }
  function queueLayout(){
    if(layoutFrame)return;
    layoutFrame=requestAnimationFrame(function(){layoutFrame=0;scan();runners.forEach(layout);start();});
  }
  scan();
  document.addEventListener('hex:page-hero-layout',queueLayout);
  document.addEventListener('hex:home-overlap-measured',queueLayout);
  window.addEventListener('hex:viewport-resize',queueLayout,{passive:true});window.addEventListener('load',queueLayout,{once:true});
  document.addEventListener('visibilitychange',function(){lastTime=0;start();});
  function reducedChange(){if(reduced.matches){if(frame)cancelAnimationFrame(frame);frame=0;}else start();}
  if(reduced.addEventListener)reduced.addEventListener('change',reducedChange);else reduced.addListener(reducedChange);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(queueLayout);
  if(window.ResizeObserver){var resize=new ResizeObserver(queueLayout);runners.forEach(function(r){resize.observe(r.surface);});}
  new MutationObserver(function(records){
    if(records.some(function(record){return Array.from(record.addedNodes).some(function(node){return node.nodeType===1&&(node.matches('.hex-bg-range,.hex-page-hero')||node.querySelector('.hex-bg-range,.hex-page-hero'));});}))queueLayout();
  }).observe(document.body,{childList:true,subtree:true});
});

/* 背景範囲：data-border-colorがある場合だけ、実寸の上端形状を2pxでなぞる。 */
hexReady(function(){
  'use strict';
  var NS='http://www.w3.org/2000/svg',items=[],frame=0,knownWidth=document.documentElement.clientWidth;
  function element(name){return document.createElementNS(NS,name);}
  function length(host,value,width){
    value=(value||'').trim();
    if(!value)return 0;
    if(/^[-\d.]+px$/.test(value))return parseFloat(value)||0;
    if(/^[-\d.]+%$/.test(value))return (parseFloat(value)||0)*width/100;
    var probe=document.createElement('span');
    probe.className='hex-bg-border-probe';
    probe.style.cssText='position:absolute!important;visibility:hidden!important;pointer-events:none!important;height:0!important;padding:0!important;margin:0!important;border:0!important;max-width:none!important;min-width:0!important;';
    probe.style.setProperty('width',value,'important');host.appendChild(probe);
    var result=probe.getBoundingClientRect().width;probe.remove();return result;
  }
  // 座標は背景のSVGマスクと共通。px座標で作成し、拡大・縮小しても線幅は2px。
  function geometry(w,d,kind,period){
    var paths=[],reverse=false;
    if(kind==='curve-top')paths.push('M0 '+d+' Q'+w/2+' '+(-d)+' '+w+' '+d);
    else if(kind==='curve-bottom')paths.push('M0 0 Q'+w/2+' '+(d*2)+' '+w+' 0');
    else if(kind==='round'){
      var r=Math.min(d,w/2);
      paths.push('M0 '+r+' A'+r+' '+r+' 0 0 1 '+r+' 0 H'+(w-r)+' A'+r+' '+r+' 0 0 1 '+w+' '+r);
    }else if(kind==='arrow'){
      paths.push('M0 0 H'+(w/2-38)+' L'+w/2+' 26 L'+(w/2+38)+' 0 H'+w);
    }else if(kind==='slant-left')paths.push('M0 0 L'+w+' '+(d*.9));
    else if(kind==='slant-right')paths.push('M0 '+(d*.9)+' L'+w+' 0');
    else if(kind==='wave'||kind==='wave-right'||kind==='triangle'){
      period=Math.max(period||w,1);reverse=kind==='wave-right';
      // 端数のある最終周期はSVGの表示枠で切り取り、CSSのrepeat-xと位相を合わせる。
      var commands=['M0 '+(kind==='triangle'?d*.425:d*.5)];
      for(var offset=0;offset<w;offset+=period){
        function x(n){return offset+period*n/100;}
        function y(n){return d*n/100;}
        if(kind==='triangle')commands.push('L'+x(25)+' 0 L'+x(75)+' '+y(85)+' L'+x(100)+' '+y(42.5));
        else commands.push(
          'C'+x(8.333)+' '+y(22.386)+' '+x(16.667)+' 0 '+x(25)+' 0',
          'C'+x(33.333)+' 0 '+x(41.667)+' '+y(22.386)+' '+x(50)+' '+y(50),
          'C'+x(58.333)+' '+y(77.614)+' '+x(66.667)+' '+y(100)+' '+x(75)+' '+y(100),
          'C'+x(83.333)+' '+y(100)+' '+x(91.667)+' '+y(77.614)+' '+x(100)+' '+y(50)
        );
      }
      paths.push(commands.join(' '));
    }else paths.push('M0 0 H'+w);
    return {paths:paths,reverse:reverse};
  }
  function draw(item){
    var host=item.host;if(!host.isConnected)return;
    var pseudo=getComputedStyle(host,'::before'),style=getComputedStyle(host),classes=host.classList;
    var w=parseFloat(pseudo.width)||document.documentElement.clientWidth;
    var d=length(host,style.getPropertyValue('--hex-bg-upper-depth'),w),kind='flat',period=w;
    if(classes.contains('hex-bg-decoration-start')){
      if(classes.contains('hex-bg-curve-top'))kind='curve-top';
      else if(classes.contains('hex-bg-curve-bottom'))kind='curve-bottom';
      else if(classes.contains('hex-bg-round-top'))kind='round';
      else if(classes.contains('hex-bg-arrow'))kind='arrow';
      else if(classes.contains('hex-bg-slant-left'))kind='slant-left';
      else if(classes.contains('hex-bg-slant-right'))kind='slant-right';
      else if(classes.contains('hex-bg-triangle-medium')||classes.contains('hex-bg-triangle-small')){
        kind='triangle';period=length(host,style.getPropertyValue('--hex-angular-upper-width'),w)||w;
      }else if(['hex-bg-wave-large','hex-bg-wave-large-left','hex-bg-wave-large-right','hex-bg-wave-medium','hex-bg-wave-small'].some(function(c){return classes.contains(c);})){ 
        kind=classes.contains('hex-bg-wave-large-right')?'wave-right':'wave';
        period=length(host,style.getPropertyValue('--hex-wave-upper-width'),w)||w;
      }
    }
    if(kind==='round')d=Math.min(d,parseFloat(pseudo.height)||d,w/2);
    if(kind==='flat')d=0;
    if(kind==='arrow')d=26;
    if(!(w>0))return;
    var top=(parseFloat(pseudo.top)||0)-1;
    var key=[w,d,kind,period,pseudo.left,top,pseudo.transform].join('|');
    if(key===item.key)return;item.key=key;
    var svg=item.svg;
    svg.style.setProperty('width',w+'px','important');
    svg.style.setProperty('height',Math.max(d+2,2)+'px','important');
    svg.style.setProperty('left',pseudo.left==='auto'?'calc(50% - '+w/2+'px)':pseudo.left,'important');
    svg.style.setProperty('top',top+'px','important');
    svg.style.setProperty('transform',pseudo.transform||'none','important');
    svg.setAttribute('viewBox','0 -1 '+w+' '+Math.max(d+2,2));
    while(svg.firstChild)svg.removeChild(svg.firstChild);
    var result=geometry(w,d,kind,period);
    result.paths.forEach(function(commands){
      var path=element('path');path.setAttribute('d',commands);
      path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
      path.setAttribute('stroke-width','2');path.setAttribute('vector-effect','non-scaling-stroke');
      path.setAttribute('stroke-linejoin','round');
      if(result.reverse)path.setAttribute('transform','translate('+w+' 0) scale(-1 1)');
      svg.appendChild(path);
    });
  }
  function run(){frame=0;items.forEach(draw);}
  function queue(){if(!frame)frame=requestAnimationFrame(run);}
  var observer=window.ResizeObserver?new ResizeObserver(queue):null;
  document.querySelectorAll('.hex-bg-range[data-border-color]').forEach(function(host){
    var color=(host.dataset.borderColor||'').trim();
    if(!color||!window.CSS||!CSS.supports('color',color))return;
    var svg=element('svg');
    svg.setAttribute('class','hex-bg-top-border hex-motion-auto-off');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.setAttribute('preserveAspectRatio','none');
    host.style.setProperty('--hex-bg-border-color',color);
    host.appendChild(svg);items.push({host:host,svg:svg,key:''});
    if(observer)observer.observe(host);
  });
  if(!items.length)return;
  queue();
  window.addEventListener('load',queue,{once:true});
  function widthChanged(){var w=document.documentElement.clientWidth;if(w!==knownWidth){knownWidth=w;queue();}}
  window.addEventListener('resize',widthChanged,{passive:true});
  window.addEventListener('hex:viewport-resize',widthChanged,{passive:true});
  document.addEventListener('hex:hero-layout-updated',queue);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(queue);
});

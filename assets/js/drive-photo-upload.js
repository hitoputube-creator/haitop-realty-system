/* Shared by HITOP and KTOP. Original photos stay private in the owner's Drive. */
(function () {
  'use strict';
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxy3XX-t5dIo0XMPidHHPadQIE7AdPYDZJ_wRr7hGKsENERCZ2FpqPcBYC3Blg7zh-qRQ/exec';
  const MAX_BYTES = 30 * 1024 * 1024;
  let busy = false;
  const mimeFor = file => file.type || ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',heic:'image/heic',heif:'image/heif'}[file.name.split('.').pop().toLowerCase()] || '');
  const text = (tag, value) => { const el = document.createElement(tag); el.textContent = value; return el; };
  function current() {
    if (typeof _currentItem === 'undefined' || !_currentItem || !_currentItem.id) throw new Error('매물을 먼저 저장해 주세요.');
    return {id:_currentItem.id, title:_currentItem.title || _currentItem.address || _currentItem.id};
  }
  async function request(item, action, extra) {
    await window.hitopAuthReady;
    const {data, error} = await hitopAuthClient.auth.getSession();
    if (error || !data.session) throw new Error('로그인이 만료됐어요. 다시 로그인해 주세요.');
    const res = await fetch(ENDPOINT, {
      method:'POST', redirect:'follow', headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify(Object.assign({office:OfficeConfig.id, listingId:item.id, listingName:item.title, action, token:data.session.access_token}, extra || {}))
    });
    if(!res.ok) throw new Error('드라이브 응답을 받지 못했어요. 잠시 후 다시 시도해 주세요.');
    let result;
    try { result = await res.json(); } catch (_) { throw new Error('드라이브 연결 권한을 확인해 주세요.'); }
    if (!result.ok) throw new Error(result.error || '사진 저장에 실패했어요.');
    return result;
  }
  async function connect(item, url) {
    if (!/^https:\/\/drive\.google\.com\/drive\/folders\/[A-Za-z0-9_-]+$/.test(url)) throw new Error('폴더 주소를 확인하지 못했어요.');
    // Read latest JSON, then update only that JSON field. Do not overwrite prices/images.
    const {data:row,error:readError} = await hitopAuthClient.from('listings').select('data').eq('id',item.id).single();
    if(readError) throw new Error('폴더는 만들었지만 매물 연결을 읽지 못했어요: '+readError.message);
    const saved = row.data || {};
    const links = Array.isArray(saved.drive_links) ? saved.drive_links.slice() : [];
    if(!links.some(link => link && String(link.url || '').replace(/\/$/,'') === url.replace(/\/$/,''))) {
      links.push({name:'매물사진 (구글드라이브)',url});
      const {data:changed,error} = await hitopAuthClient.from('listings').update({data:Object.assign({},saved,{drive_links:links})}).eq('id',item.id).eq('data',JSON.stringify(saved)).select('id');
      if(error) throw new Error('폴더는 만들었지만 매물 연결 저장에 실패했어요: '+error.message);
      if(!changed || !changed.length) throw new Error('다른 수정이 동시에 저장됐어요. 다시 시도하면 최신 내용에 연결합니다.');
    }
    if(typeof _currentItem !== 'undefined' && _currentItem && _currentItem.id === item.id) {
      _currentItem.drive_links = links;
      const host = document.getElementById('driveLinksArea');
      if(host) {
        // renderDetail escapes labels and URLs using the existing page renderer.
        const fragment = document.createElement('div'); fragment.innerHTML = renderDetail(_currentItem);
        const next = fragment.querySelector('#driveLinksArea');
        if(next) host.replaceChildren(...next.childNodes);
      }
    }
  }
  function toBase64(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader(); reader.onload=()=>resolve(String(reader.result).split(',')[1]);
      reader.onerror=()=>reject(new Error('사진 파일을 읽지 못했어요.')); reader.readAsDataURL(file);
    });
  }
  function makeDialog(item, files) {
    const dialog=document.createElement('dialog'); dialog.setAttribute('aria-label','드라이브 매물사진 저장');
    dialog.className='drive-photo-dialog';
    dialog.style.cssText='max-width:540px;width:calc(100% - 32px);border:1px solid var(--rp-line,var(--line,#dfe7e5));border-radius:12px;padding:22px;background:var(--card,#fff);color:var(--text,#243c37);box-shadow:0 12px 42px #0003;';
    dialog.append(text('h3','드라이브에 매물사진 저장'),text('p','저장할 매물: '+item.title),text('p',(OfficeConfig.id==='ktop'?'케이탑 매물사진':'하이탑부동산 / 매물사진')+' / '+item.title));
    const note=text('p','원본 사진은 비공개로 저장합니다. 홈페이지 사진과 기존 자료는 바뀌지 않습니다.');note.style.cssText='font-size:13px;line-height:1.6;color:var(--text-muted,#687c77)';dialog.append(note);
    const list=document.createElement('ul'); list.style.cssText='max-height:210px;overflow:auto;padding-left:20px;font-size:13px;line-height:1.8;';
    files.forEach(file=>list.append(text('li',file.name+' ('+(file.size/1024/1024).toFixed(1)+'MB)')));dialog.append(list);
    const status=text('p',files.length+'장, 원본 그대로 저장'); status.setAttribute('role','status');status.style.cssText='font-size:13px;white-space:pre-wrap;line-height:1.6';dialog.append(status);
    const folderLink=document.createElement('a');folderLink.textContent='드라이브 폴더 열기';folderLink.target='_blank';folderLink.rel='noopener';folderLink.hidden=true;folderLink.style.cssText='display:none;margin-bottom:14px';dialog.append(folderLink);
    const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;justify-content:flex-end;';
    const cancel=text('button','취소');cancel.className='btn btn-ghost';cancel.type='button';cancel.onclick=()=>{dialog.close();dialog.remove();};
    const submit=text('button','사진 '+files.length+'장 저장');submit.className='btn btn-primary';submit.type='button';actions.append(cancel,submit);dialog.append(actions);
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});document.body.append(dialog);dialog.showModal();
    submit.onclick=async()=>{
      if(busy)return;busy=true;submit.disabled=true;cancel.disabled=true;
      let completed=0,duplicates=0;
      try {
        status.textContent='매물사진 폴더를 확인하고 연결하는 중…';
        const folder=await request(item,'folder');folderLink.href=folder.folderUrl;folderLink.hidden=false;folderLink.style.display='inline-block';
        await connect(item,folder.folderUrl);
        for(const file of files) {
          status.textContent=(completed+1)+' / '+files.length+'장 저장 중: '+file.name;
          const result=await request(item,'upload',{fileName:file.name,mimeType:mimeFor(file),data:await toBase64(file)});
          completed++;if(result.duplicate)duplicates++;
        }
        status.textContent=files.length+'장 저장 확인 완료'+(duplicates?' (이미 저장된 사진 '+duplicates+'장 포함)':'')+'\n이 매물의 드라이브 링크에 폴더를 연결했습니다.';
        submit.remove();cancel.textContent='닫기';
      } catch(error) {
        status.textContent='확인 필요: '+error.message+'\n저장 확인된 사진: '+completed+' / '+files.length+'장. 다시 시도하면 같은 이름·내용의 파일은 중복 저장하지 않습니다.';
        submit.textContent='다시 시도';submit.disabled=false;
      } finally {busy=false;cancel.disabled=false;}
    };
  }
  window.openDrivePhotoUpload=function () {
    try {
      if(busy)throw new Error('사진을 저장 중이에요. 잠시 기다려 주세요.');
      const item=current(), input=document.createElement('input');input.type='file';input.multiple=true;input.accept='image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';
      input.onchange=()=>{
        const files=Array.from(input.files || []);if(!files.length)return;
        const invalid=files.find(f=>!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(mimeFor(f)) || !f.size || f.size>MAX_BYTES);
        if(invalid){showToast(invalid.name+': 사진 파일만, 한 장당 30MB까지 올릴 수 있어요.');return;}
        makeDialog(item,files);
      };input.click();
    } catch(error) {showToast(error.message);}
  };
})();

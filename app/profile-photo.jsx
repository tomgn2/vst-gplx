'use client';
import {useState,useRef,useEffect} from 'react';
import {Camera} from 'lucide-react';
import {useSession} from './session';

async function prepare(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)
    throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>{throw Error('Không đọc được ảnh. Hãy chọn ảnh khác.');});
  try{
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    const side=Math.min(bitmap.width,bitmap.height);
    // Chỉ gửi vùng ảnh vuông đã nén, dưới giới hạn 16 KiB của VPS.
    for(const size of [256,192,128]){
      canvas.width=canvas.height=size;
      ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
      ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,size,size);
      for(const quality of [.9,.72,.52]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        if(blob&&blob.size<=16384)return blob;
      }
    }
    throw Error('Không nén được ảnh. Hãy chọn ảnh khác.');
  }finally{bitmap.close();}
}

export default function ProfilePhoto({email}){
  const {user,updatePhoto,refresh}=useSession();
  const picker=useRef(null);
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  useEffect(()=>()=>{if(draft)URL.revokeObjectURL(draft.url);},[draft]);
  async function perform(task){
    setBusy(true);setError('');setMessage('');
    try{await task();}catch(e){setError(e.message||'Không cập nhật được ảnh.');}
    finally{setBusy(false);}
  }
  async function save(remove){
    if(remove&&!confirm('Xóa ảnh đại diện và dùng lại chữ cái đầu?'))return;
    await perform(async()=>{
      const res=await fetch('/api/v1/avatar',{method:remove?'DELETE':'POST',headers:{'X-VST-Avatar':'1'},body:remove?undefined:draft.blob});
      const data=await res.json().catch(()=>null);
      if(!res.ok||!data)throw Error(data?.error||'Không lưu được ảnh. Vui lòng thử lại.');
      if(user)updatePhoto(data.avatar);else await refresh();
      setDraft(null);setMessage(remove?'Đã xóa ảnh đại diện.':'Đã lưu ảnh đại diện.');
    });
  }
  const src=draft?.url||user?.avatar;
  return <section className="vst-panel profile-photo">
    <div className="profile-preview">{src?<img src={src} width={104} height={104} alt={draft?'Xem trước ảnh đại diện':'Ảnh đại diện'}/>:(user?.manager||email)[0].toUpperCase()}</div>
    <div><h2>Ảnh đại diện</h2><p>JPG, PNG hoặc WebP, tối đa 10 MB. Ảnh được cắt vuông ở giữa.</p>
      <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={event=>{
        const file=event.target.files?.[0];event.target.value='';
        if(file)void perform(async()=>{
          const blob=await prepare(file);
          setDraft({blob,url:URL.createObjectURL(blob)});
        });
      }}/>
      <div className="profile-buttons">
        <button disabled={busy} onClick={()=>picker.current.click()}><Camera size={17}/>{draft?'Chọn ảnh khác':src?'Đổi ảnh':'Chọn ảnh'}</button>
        {draft?<><button className="btn btn-primary" disabled={busy} onClick={()=>save(false)}>Lưu ảnh</button>
          <button disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Hủy</button></>
          :src&&<button disabled={busy} onClick={()=>save(true)}>Xóa ảnh</button>}
      </div>
      {error&&<p role="alert">{error}</p>}
      <p role="status">{busy?'Đang xử lý ảnh…':message}</p>
    </div>
  </section>;
}

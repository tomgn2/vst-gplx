'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {SiteHeader} from './site-header';
import dynamic from 'next/dynamic';
import './training.css';
const Dashboard=dynamic(()=>import('./manager-dashboard'),{loading:()=> <SiteHeader/>});

const statusLabel={active:'Đang học',pending:'Chờ duyệt',declined:'Đã từ chối',left:'Đã rời lớp'};
const date=value=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value));
async function api(params={},body){
  const response=await fetch(`/api/v1/manager?${new URLSearchParams(params)}`,body?
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}

function Invite({label,path,code}){
  const [qr,setQr]=useState('');
  async function showQr(){
    const {default:QRCode}=await import('qrcode');
    setQr(await QRCode.toDataURL(new URL(path,window.location.origin).href,{width:200,margin:2}));
  }
  return <details key={code}><summary>{label}</summary>
    <p>Mã mời: <code>{code}</code></p>
    <div className="training-actions"><Link href={path}>Mở link mời</Link>
      <button onClick={showQr}>Hiện mã QR</button></div>
    {qr&&<img src={qr} width={200} height={200} alt={`Mã QR: ${label}`}/>}
  </details>;
}

export default function Training({mode,initialCode}){
  const [data,setData]=useState(null);
  const [code,setCode]=useState(initialCode||''),[invites,setInvites]=useState(null);
  const [message,setMessage]=useState(''),[notice,setNotice]=useState(''),[signedOut,setSignedOut]=useState(false);
  const [busy,setBusy]=useState(false);
  const title={manager:'Quản lý học viên',student:'Lớp học của tôi',join:'Tham gia lớp học'}[mode];
  async function perform(task){
    setBusy(true);setMessage('');setNotice('');
    try{await task();}
    catch(e){
      if(e.status===401){setSignedOut(true);setData(null);}
      else setMessage(e.message||'Không kết nối được.');
    }
    finally{setBusy(false);}
  }
  const load=async()=>setData(await api());
  const find=async value=>setInvites(await api({invite:value.trim()||'-'}));
  useEffect(()=>{
    if(mode!=='join')void perform(load);
    else if(initialCode)void perform(()=>find(initialCode));
  },[mode,initialCode]);
  const send=(body,after)=>perform(async()=>{await api({},body);await after();});
  const login=`/tai-khoan?next=${encodeURIComponent(mode==='manager'?'/quan-ly':'/lop-hoc')}`;
  const memberships=data?.memberships.filter(m=>m.status==='active'||m.status==='pending');
  if(mode==='manager'&&data?.manager)return <Dashboard data={data} api={api} Invite={Invite} onLogout={()=>{setSignedOut(true);setData(null);}}/>;
  return <><SiteHeader/>
    <main className="training">
      <h1>{title}</h1>
      {busy&&<p role="status">Đang xử lý…</p>}
      {message&&<p className="training-error" role="alert">{message}</p>}
      {notice&&<p role="status">{notice}</p>}
      {signedOut&&<section className="training-panel">
        <h2>Bạn chưa đăng nhập</h2>
        <p>Đăng nhập bằng tài khoản {mode==='manager'?'được cấp quyền quản lý':'học viên'} để tiếp tục.</p>
        <Link className="btn btn-primary" href={login}>Đăng nhập</Link>
      </section>}
      <fieldset className="training-fields" disabled={busy}>
      {mode==='join'&&<>
        <form className="training-actions" onSubmit={event=>{event.preventDefault();setInvites(null);void perform(()=>find(code));}}>
          <label>Mã lớp hoặc mã quản lý<input type="text" value={code} placeholder="Ví dụ: K7M2" autoCapitalize="characters" spellCheck={false}
            onChange={event=>{setCode(event.target.value.trim().toUpperCase());setInvites(null);}}
            minLength={4} maxLength={code.length>4?32:4} required/></label>
          <button className="btn btn-secondary">Tìm lớp</button>
        </form>
        {invites?.classes.length===0&&<p>Không có lớp đang nhận học viên cho mã này.</p>}
        {invites?.classes.length>0&&<form className="training-panel training-form" onSubmit={event=>{
          event.preventDefault();
          const fields=new FormData(event.currentTarget);
          void send({action:'join',code:fields.get('invite'),name:fields.get('name'),consent:fields.has('consent')},()=>{
            setInvites(null);setNotice('Đã gửi yêu cầu. Quản lý lớp sẽ duyệt trước khi xem được tiến độ của bạn.');
          });
        }}>
          <label>Chọn lớp<select name="invite">{invites.classes.map(c=><option key={c.invite_code} value={c.invite_code}>
            {c.name} · Hạng {c.license} · {c.manager}{c.exam_date?` · Dự thi ${date(c.exam_date)}`:''}</option>)}</select></label>
          {invites.signedIn?<><label>Họ và tên<input name="name" type="text" maxLength={100} required autoComplete="name"/></label>
            <label className="training-consent"><input name="consent" type="checkbox" required/> Tôi đồng ý chia sẻ họ tên, tiến độ tích lũy của hạng này và các đề bắt đầu sau khi được duyệt với quản lý lớp. Tôi có thể rời lớp để ngừng chia sẻ.</label>
            <button className="btn btn-primary">Gửi yêu cầu tham gia</button></>
            :<Link className="btn btn-primary" href={`/tai-khoan?next=${encodeURIComponent(`/tham-gia/${code.trim().toUpperCase()}`)}`}>Đăng nhập để tham gia</Link>}
        </form>}
      </>}
      {mode==='student'&&data&&<>
        <p><Link className="btn btn-primary" href="/tham-gia">Tham gia lớp</Link></p>
        {!memberships.length&&<p>Bạn chưa có lớp đang học hoặc chờ duyệt.</p>}
        {memberships.map(c=><section className="training-panel" key={c.id}>
          {c.status==='active'&&c.reminder&&<p><strong>Lời nhắc từ quản lý:</strong> {c.reminder}</p>}
          <h2>{c.name}</h2><p>Hạng {c.license} · {c.manager} · {statusLabel[c.status]}{c.exam_date?` · Dự thi ${date(c.exam_date)}`:''}</p>
          <div className="training-actions">
            {c.status==='active'&&<><Link href={`/hoc/${c.license.toLowerCase()}`}>Ôn tập</Link><Link href={`/thi-thu/${c.license.toLowerCase()}`}>Thi thử</Link></>}
            <button onClick={()=>{if(confirm('Rời lớp và ngừng chia sẻ tiến độ với quản lý?'))void send({action:'leave',classId:c.id},load);}}>{c.status==='pending'?'Hủy yêu cầu':'Rời lớp'}</button>
          </div>
        </section>)}
      </>}
      {mode==='manager'&&data&&!data.manager&&<p>Tài khoản chưa được cấp quyền quản lý. Liên hệ quản trị viên VST để được cấp quyền.</p>}
      </fieldset>
    </main></>;
}

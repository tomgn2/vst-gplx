'use client';
import {useEffect,useRef,useState} from 'react';
import {Users,BookOpen,ClipboardCheck,Target,TriangleAlert,Download,Plus,QrCode,X,ArrowUpDown,RefreshCw} from 'lucide-react';
import {SiteHeader} from './site-header';
import Charts,{classify,states,Lines,shortDate} from './class-charts';
import './manager.css';

const columns=[['display_name','Học viên'],['progress','Tiến độ'],['accuracy','Tỷ lệ đúng'],['critical_wrong','Sai điểm liệt'],['exams','Đã thi'],['passed','Đề đạt'],['average','Điểm TB'],['last_day','Gần nhất'],['state','Trạng thái']];
const format=d=>d?new Date(d).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const percent=n=>n==null?'—':`${Math.round(n)}%`;
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
const codeOf=m=>`HV-${m.student_id.slice(0,8).toUpperCase()}`;

async function exportSheet(rows,course){
  const {default:write}=await import('write-excel-file/universal');
  const table=[['Mã',...columns.map(c=>c[1])],...rows.map(m=>[codeOf(m),m.display_name,
    m.total?`${m.studied}/${m.total}`:'—',percent(m.accuracy),m.critical_wrong,m.exams,m.passed,m.average,format(m.last_day),states[m.state][0]])];
  const blob=await write(table.map((r,i)=>r.map(v=>({type:String,value:String(v??'—'),fontWeight:i?'normal':'bold'}))),
    {columns:table[0].map((_,i)=>({width:i===1?32:18}))}).toBlob();
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=`${course.name}.xlsx`;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}

function Panel({close,title,children,error,busy}){
  const ref=useRef(null);
  useEffect(()=>{ref.current.showModal();},[]);
  return <dialog className="md-panel" ref={ref} onCancel={close} aria-label={title}>
    <header className="md-row"><h2>{title}</h2><button aria-label="Đóng" onClick={close}><X size={20}/></button></header>
    {error&&<p role="alert" className="training-error">{error}</p>}
    <fieldset className="training-fields" disabled={busy}>{children}</fieldset>
  </dialog>;
}

function Profile({person,course,api,run,change,edit}){
  const [tab,setTab]=useState('Tổng quan'),[detail,setDetail]=useState(null);
  const [wrong,setWrong]=useState(false);
  const latest=person.history.slice(0,10).reverse();
  const questions=detail?.questions.filter(q=>!wrong||detail.exam.answers[q.number]!==q.correct_index);
  if(detail)return <>
    <button onClick={()=>setDetail(null)}>← Lịch sử thi</button>
    <h3>{format(detail.exam.completed_at)} · {detail.exam.score}/{detail.questions.length} · {detail.exam.passed?'Đạt':'Chưa đạt'}</h3>
    <label><input type="checkbox" checked={wrong} onChange={e=>setWrong(e.target.checked)}/> Chỉ xem câu sai và bỏ trống</label>
    {!questions.length&&<p>Không có câu sai.</p>}
    {questions.map(q=><article key={q.number}>
      <strong>Câu {q.number}. {q.prompt} {q.critical&&'(điểm liệt)'}</strong>
      {q.image_url&&<img src={q.image_url} loading="lazy" alt={`Minh họa câu ${q.number}`}/>}
      <p>Đã chọn: {q.choices[detail.exam.answers[q.number]]??'Chưa trả lời'}<br/>Đáp án: {q.choices[q.correct_index]}</p>
    </article>)}
  </>;
  return <>
    <p>{codeOf(person)} · Hạng {course.license} · Duyệt ngày {format(person.approved_at)}</p>
    <div className="md-tabs">{['Tổng quan','Lịch sử thi','Ghi chú'].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>setTab(k)}>{k}</button>)}</div>
    {tab==='Tổng quan'&&<>
      <p>Đã luyện {person.studied}/{person.total} câu · Tỷ lệ đúng {percent(person.accuracy)}</p>
      <progress value={person.studied} max={person.total||1}/>
      <p>Điểm liệt đúng lần gần nhất: {person.critical_ok}/{person.critical_total} · Còn sai {person.critical_wrong}</p>
      <progress value={person.critical_ok} max={person.critical_total||1}/>
      <h3>Kết quả {latest.length||''} đề gần nhất</h3>
      {latest.length?<Lines days={latest.map(e=>({date:shortDate(e.completed_at),score:e.score}))} tracks={[['score','Điểm','#16803c']]} limit={latest[0].total}/>:<p>Chưa có đề đã nộp.</p>}
      <div className="md-row"><button onClick={()=>edit('remind',[person])}>Gửi nhắc nhở</button>
        <button className="md-danger" onClick={()=>confirm('Xóa học viên khỏi lớp và thu hồi quyền xem?')&&change('remove',person)}>Xóa khỏi lớp</button></div>
    </>}
    {tab==='Ghi chú'&&<><p>{person.manager_note||'Chưa có ghi chú riêng.'}</p><button onClick={()=>edit('note',[person])}>Sửa ghi chú</button></>}
    {tab==='Lịch sử thi'&&<>
      {!person.history.length&&<p>Chưa có đề đã nộp.</p>}
      {person.history.map(e=><article key={e.id} className="md-row">
        <span>{format(e.completed_at)} · {e.score}/{e.total} · {e.passed?'Đạt':'Chưa đạt'}<br/>{Math.floor(e.seconds/60)} phút {e.seconds%60} giây</span>
        <button onClick={()=>run(async()=>setDetail(await api({class:course.id,student:person.student_id,exam:e.id})))}>Xem bài</button>
      </article>)}
    </>}
  </>;
}

export default function Dashboard({data,api,Invite,onLogout}){
  const [classes,setClasses]=useState(data.classes);
  const [selection,setSelection]=useState(null),[panel,setPanel]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [section,setSection]=useState('Tổng quan'),[query,setQuery]=useState(''),[status,setStatus]=useState('all');
  const reports=section==='Báo cáo';
  const [sort,setSort]=useState(['display_name',1]),[page,setPage]=useState(0),[size,setSize]=useState(20);
  const [checked,setChecked]=useState([]);
  const roster=useRef(null);
  const course=selection?.course;
  async function run(task){
    setBusy(true);setError('');setNotice('');
    try{await task();}catch(e){if(e.status===401)onLogout();else setError(e.message||'Không tải được dữ liệu.');}
    finally{setBusy(false);}
  }
  async function open(id){
    const result=await api({class:id});
    setSelection(result);setChecked([]);setPanel(null);setPage(0);
    if(course?.id!==id){setQuery('');setStatus('all');}
  }
  useEffect(()=>{if(data.classes[0])void run(()=>open(data.classes[0].id));},[data]);
  const change=(action,m,values={})=>run(async()=>{
    const result=await api({},{action,studentId:m?.student_id,classId:course?.id,...values});
    setClasses((await api()).classes);
    await open(result.id||course.id);
    if(action==='remind')setNotice(`Đã cập nhật lời nhắc cho ${result.count} học viên.`);
  });
  const edit=(action,list)=>setPanel({type:action,title:action==='note'?'Ghi chú riêng':`Nhắc học · ${list.length} học viên`,list});
  function filter(key){
    setPage(0);setQuery('');setStatus(key);setChecked([]);
    roster.current?.scrollIntoView({block:'start'});
  }
  const members=(selection?.members||[]).map(m=>({...m,state:classify(m),progress:m.total?100*m.studied/m.total:null}));
  const active=members.filter(m=>m.status==='active');
  const sum=key=>active.reduce((s,m)=>s+m[key],0);
  const cards=[
    ['Học viên',active.length,Users,'all'],
    ['Tiến độ TB',percent(active.length&&active[0].total?sum('progress')/active.length:null),BookOpen,'studied'],
    ['Đề đã nộp',sum('exams'),ClipboardCheck,'exam'],
    ['Tỷ lệ đề đạt',percent(sum('exams')?100*sum('passed')/sum('exams'):null),Target,'passed'],
    ['Cần hỗ trợ',active.filter(m=>m.state==='help').length,TriangleAlert,'help']
  ];
  const filters={all:'Tất cả đã duyệt',pending:'Chờ duyệt',...Object.fromEntries(Object.entries(states).map(([k,v])=>[k,v[0]])),studied:'Đã luyện',exam:'Đã thi',passed:'Có đề đạt'};
  const match=(m,k)=>k==='all'?m.status==='active':k==='studied'?m.studied:k==='exam'?m.exams:k==='passed'?m.passed:m.state===k;
  const [key,dir]=sort;
  const rows=members.filter(m=>match(m,status)&&normalize(`${m.display_name} ${codeOf(m)}`).includes(normalize(query.trim())))
    .sort((a,b)=>dir*(typeof a[key]==='number'||typeof b[key]==='number'?(a[key]??-1)-(b[key]??-1):String(a[key]??'').localeCompare(String(b[key]??''),'vi')));
  const visible=rows.slice(page*size,page*size+size);
  const show=m=>run(async()=>{
    const {exams}=await api({class:course.id,student:m.student_id});
    setPanel({type:'profile',title:m.display_name,person:{...m,history:exams}});
  });
  return <div className="md-shell">
    <SiteHeader/>
    <nav className="md-subnav" aria-label="Quản lý đào tạo">
      {['Tổng quan','Lớp học','Học viên','Báo cáo'].map(label=><button key={label} aria-current={section===label?'page':undefined}
        onClick={()=>{setSection(label);window.scrollTo(0,0);}}>{label}</button>)}
    </nav>
    <main className="md-main">
      <div className="md-row"><h1>{{'Tổng quan':'Tổng quan lớp học','Lớp học':'Lớp đang quản lý','Học viên':'Quản lý học viên','Báo cáo':'Báo cáo lớp học'}[section]}</h1>
        <button className="btn btn-primary" onClick={()=>setPanel({type:'create',title:'Tạo lớp mới'})}><Plus size={18}/>Tạo lớp mới</button></div>
      {error&&!panel&&<p className="training-error" role="alert">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      <fieldset className="training-fields" disabled={busy} aria-busy={busy}>
        {classes.length>0?<div className="md-row md-toolbar">
          <select aria-label="Chọn lớp" value={course?.id||''} onChange={e=>run(()=>open(e.target.value))}>
            {!course&&<option value="">Chọn lớp</option>}
            {classes.map(c=><option key={c.id} value={c.id}>{c.name} · {c.license}{c.pending?` (${c.pending} chờ duyệt)`:''}</option>)}
          </select>
          {course&&<>
            {course.exam_date&&<span>Dự thi {format(course.exam_date)}</span>}
            <button aria-label="Làm mới" onClick={()=>run(async()=>{setClasses((await api()).classes);await open(course.id);})}><RefreshCw size={17}/></button>
            <button onClick={()=>setPanel({type:'invite',title:'Mời học viên'})}><QrCode size={18}/>Mời học viên</button>
          </>}
        </div>:<p>Bạn chưa có lớp. Tạo lớp mới để nhận học viên.</p>}
        {busy&&!course&&<p role="status">Đang tải lớp…</p>}
        {section==='Lớp học'?<div className="md-courses">{classes.map(c=>
          <button key={c.id} onClick={()=>run(async()=>{await open(c.id);setSection('Tổng quan');})}>
            <strong>{c.name} · Hạng {c.license}</strong>
            <span>{c.active} học viên · {c.pending} chờ duyệt · {c.open?'Đang nhận học viên':'Đã khóa mời'}</span>
          </button>)}</div>:course&&<>
          {section!=='Học viên'&&<><div className="md-metrics">{cards.map(([label,value,Icon,k])=>
            <button key={k} onClick={()=>filter(k)} title={`Lọc: ${filters[k]}`}><Icon size={20}/>{label}<strong>{value}</strong></button>)}</div>
          <Charts key={course.id} active={active} filter={filter} reports={reports}/></>}
          <section ref={roster} className="md-roster">
            <div className="md-row"><h2>Danh sách học viên ({rows.length})</h2>
              <button disabled={!rows.length} onClick={()=>run(()=>exportSheet(rows,course))}><Download size={17}/>Xuất Excel</button></div>
            <div className="md-row md-tools">
              <div className="md-tabs">{['all','pending','help','new'].map(k=><button key={k} aria-pressed={status===k} onClick={()=>filter(k)}>{k==='all'?'Đã duyệt':filters[k]} ({members.filter(m=>match(m,k)).length})</button>)}</div>
              <input type="search" placeholder="Tìm tên, mã học viên…" aria-label="Tìm học viên" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);setChecked([]);}}/>
              <select value={status} aria-label="Trạng thái" onChange={e=>filter(e.target.value)}>{Object.entries(filters).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select>
            </div>
            {checked.length>0&&<button onClick={()=>edit('remind',active.filter(m=>checked.includes(m.student_id)))}>Nhắc học {checked.length} học viên</button>}
            <div className="md-scroll" role="region" tabIndex={0} aria-label="Bảng học viên">
              <table><thead><tr><th>{status!=='pending'&&<input aria-label="Chọn trang này" type="checkbox" checked={!!visible.length&&visible.every(m=>checked.includes(m.student_id))} onChange={e=>{
                const ids=visible.map(m=>m.student_id);
                setChecked(e.target.checked?[...new Set([...checked,...ids])]:checked.filter(id=>!ids.includes(id)));
              }}/>}</th>
              {columns.slice(0,status==='pending'?1:columns.length).map(([k,l])=><th key={k} aria-sort={key===k?(dir===1?'ascending':'descending'):'none'}>
                <button onClick={()=>{setSort([k,key===k?-dir:1]);setPage(0);}}>{l}{key===k?(dir===1?' ↑':' ↓'):<ArrowUpDown size={12}/>}</button>
              </th>)}
              {status==='pending'&&<><th>Ngày gửi</th><th>Thao tác</th></>}
              </tr></thead><tbody>
                {visible.map(m=><tr key={m.student_id}>
                  <td>{m.status==='active'&&<input type="checkbox" aria-label={`Chọn ${m.display_name}`} checked={checked.includes(m.student_id)} onChange={e=>setChecked(e.target.checked?[...checked,m.student_id]:checked.filter(id=>id!==m.student_id))}/>}</td>
                  <td>{m.status==='pending'?m.display_name:<button className="md-name" onClick={()=>show(m)}>{m.display_name}</button>}<small>{codeOf(m)}</small></td>
                  {m.status==='pending'?<><td>{format(m.consented_at)}</td><td><button className="btn btn-secondary" onClick={()=>change('approve',m)}>Duyệt</button> <button onClick={()=>change('decline',m)}>Từ chối</button></td></>:<>
                    <td>{m.studied}/{m.total}<progress value={m.studied} max={m.total||1}/></td>
                    <td>{percent(m.accuracy)}</td><td className={m.critical_wrong?'md-danger':''}>{m.critical_wrong}</td>
                    <td>{m.exams}</td><td>{m.exams?`${m.passed}/${m.exams}`:'—'}</td><td>{m.average??'—'}</td>
                    <td>{format(m.last_day)}</td><td><i style={{background:states[m.state][1]}}/>{states[m.state][0]}</td>
                  </>}
                </tr>)}
              </tbody></table>
              {!rows.length&&<p>Không có học viên phù hợp.</p>}
            </div>
            <div className="md-row md-foot"><small>Tiến độ tích lũy theo hạng. Hoạt động và đề thi tính từ lúc duyệt.</small>
              <select aria-label="Số dòng" value={size} onChange={e=>{setSize(+e.target.value);setPage(0);}}>{[20,50,100].map(n=><option key={n} value={n}>{n} dòng</option>)}</select>
              <button disabled={!page} onClick={()=>setPage(page-1)}>Trước</button>{page+1}/{Math.max(1,Math.ceil(rows.length/size))}
              <button disabled={(page+1)*size>=rows.length} onClick={()=>setPage(page+1)}>Sau</button></div>
          </section>
        </>}
      </fieldset>
    </main>
    {panel&&<Panel key={panel.type} title={panel.title} busy={busy} error={error} close={()=>{setPanel(null);setError('');}}>
      {panel.type==='create'&&<form className="training-form" onSubmit={e=>{e.preventDefault();change('create',null,Object.fromEntries(new FormData(e.currentTarget)));}}>
        <label>Tên lớp<input type="text" name="name" maxLength={100} required/></label>
        <label>Hạng GPLX<select name="license">{['A1','A','B','C','D'].map(g=><option key={g}>{g}</option>)}</select></label>
        <label>Ngày thi dự kiến<input type="date" name="examDate"/></label>
        <button className="btn btn-primary">Tạo lớp</button>
      </form>}
      {panel.type==='invite'&&<>
        <h3>{course.name}</h3><p>{course.open?'Đang nhận học viên':'Đã khóa lời mời'}</p>
        <Invite label="Mã, link và QR của lớp" path={`/tham-gia/${course.invite_code}`} code={course.invite_code}/>
        <Invite label="Link tuyển sinh của quản lý" path={`/m/${data.manager.invite_code}`} code={data.manager.invite_code}/>
        <div className="training-actions"><button onClick={()=>change('toggle')}>{course.open?'Khóa lời mời':'Mở lời mời'}</button>
          <button onClick={()=>confirm('Đổi mã sẽ làm link cũ hết hiệu lực. Tiếp tục?')&&change('rotate')}>Đổi mã mời</button></div>
      </>}
      {panel.type==='profile'&&<Profile person={panel.person} course={course} api={api} run={run} change={change} edit={edit}/>}
      {panel.list&&<form className="training-form" onSubmit={e=>{e.preventDefault();change(panel.type,null,{ids:panel.list.map(m=>m.student_id),content:e.currentTarget.elements.content.value});}}>
        <label>{panel.type==='note'?'Chỉ quản lý lớp nhìn thấy':'Lời nhắc mới sẽ thay lời nhắc cũ trong “Lớp học của tôi”'}
          <textarea name="content" maxLength={500} rows={6} defaultValue={panel.type==='note'?panel.list[0].manager_note:panel.list.length===1?panel.list[0].reminder:''}/></label>
        <button className="btn btn-primary">Lưu</button>
      </form>}
    </Panel>}
  </div>;
}

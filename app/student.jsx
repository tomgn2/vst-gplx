'use client';
import {useEffect,useRef,useState} from 'react';
import {AlertTriangle, BarChart3, BookOpen, ChevronRight, ClipboardCheck, History, LogOut, Target, Timer, TrendingUp, Trophy, User, XCircle} from 'lucide-react';
import {Brand,SiteHeader} from './site-header';
import {useSession} from './session';
import ProfilePhoto from './profile-photo';
import {minPasswordLength,maxPasswordLength} from '../lib/password-policy';
import './student.css';

const endpoint='/api/v1/student';
const modes=[
  ['all','Ôn tập toàn bộ câu hỏi',BookOpen,'featured'],
  ['critical','Ôn câu điểm liệt',AlertTriangle,''],
  ['wrong','Ôn lại câu trả lời sai',XCircle,''],
  ['exam','Thi thử ngẫu nhiên',ClipboardCheck,''],
];
const formatDate=value=>new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'});
const percent=item=>Math.round(100*item.score/item.total);
async function api(body,license) {
  const url=!body&&license?`${endpoint}?license=${encodeURIComponent(license)}`:endpoint;
  let response;
  try{response=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);}
  catch{throw Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');}
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'Không kết nối được.');
  return data;
}
function ResultsChart({history}){
  const list=history.slice(0,7).reverse(), points=list.map((h,i)=>[30+i*71,125-percent(h)]);
  if(!list.length)return <div className="vst-empty">Chưa có điểm thi. Làm bài thi thử để theo dõi kết quả.</div>;
  return <div className="vst-chart"><svg viewBox="0 0 490 145" role="img" aria-label={`Điểm từng lượt: ${list.map(percent).join(', ')} phần trăm`}>
    {[0,25,50,75,100].map(value=><g key={value}><line className="vst-chart-grid" x1="25" x2="470" y1={125-value} y2={125-value}/><text x="0" y={129-value}>{value}</text></g>)}
    <polyline points={points.map(p=>p.join(',')).join(' ')} className="vst-chart-line"/>
    {points.map(([x,y],i)=><g key={i}><circle className="vst-chart-dot" cx={x} cy={y} r="4"/><text x={x} y={y-8} textAnchor="middle">{percent(list[i])}</text><text x={x} y="143" textAnchor="middle">L{i+1}</text></g>)}
  </svg><div className="vst-score"><Trophy size={19}/><span>Cao nhất<strong>{Math.max(...list.map(percent))}%</strong></span><Target size={19}/><span>Trung bình<strong>{Math.round(list.reduce((s,h)=>s+percent(h),0)/list.length)}%</strong></span></div></div>;
}
export default function Student({initialView='home',initialLicense,afterLogin}){
  const {refresh}=useSession();
  const [data,setData]=useState(null),[view,setView]=useState(initialView),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [register,setRegister]=useState(false),[auth,setAuth]=useState(false),[quiz,setQuiz]=useState(null),[index,setIndex]=useState(0);
  const [answers,setAnswers]=useState({}),[result,setResult]=useState(null),[left,setLeft]=useState(null);
  const autoSubmitted=useRef(null);
  const question=useRef(null);
  useEffect(()=>{
    if(view!=='quiz'||!question.current)return;
    question.current.focus({preventScroll:true});
    question.current.scrollIntoView({block:'nearest'});
  },[view,index]);
  useEffect(()=>{api(undefined,initialLicense).then(setData).catch(e=>setMessage(e.message));},[initialLicense]);
  async function perform(task){
    if(busy)return;
    setBusy(true);setMessage('');
    try{await task();}catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  function show(next){
    setMessage('');
    if(view==='quiz'&&quiz?.mode==='exam'&&next!=='quiz'&&!window.confirm('Rời bài thi và nộp các câu đã trả lời?'))return;
    if(view==='quiz'&&quiz?.mode==='exam'&&next!=='quiz'){void finish();return;}
    if(view==='quiz'&&next!=='quiz'){void perform(async()=>{if(data.student)setData(await api(undefined,initialLicense));setView(next);});return;}
    if(!data.student&&next==='profile'){setAuth(true);return;}
    setView(next);
  }
  function start(mode){
    return perform(async()=>{
      const next=await api({action:'start',mode,license:data.student?.license??data.license});
      // Tính hạn nộp theo đồng hồ máy học viên từ số giây còn lại, tránh lệch giờ giữa máy chủ và trình duyệt.
      const deadline=Number.isFinite(next.remaining)?Date.now()+next.remaining*1000:null;
      setQuiz({...next,deadline});setIndex(0);setAnswers({});setResult(null);
      setLeft(deadline?Math.max(0,next.remaining):null);
      setView('quiz');
    });
  }
  async function finish(){
    await perform(async()=>{
      setResult(await api({action:'finish',id:quiz.id,answers:data.student?undefined:
        Object.fromEntries(Object.entries(answers).map(([number,value])=>[number,value.choice]))}));
      setView('result');
      if(data.student)setData(await api(undefined,initialLicense));
    });
  }
  useEffect(()=>{
    if(view!=='quiz'||!quiz?.deadline)return;
    const timer=setInterval(()=>setLeft(Math.max(0,Math.ceil((quiz.deadline-Date.now())/1000))),250);
    return ()=>clearInterval(timer);
  },[view,quiz]);
  // Tự nộp một lần khi hết giờ, kể cả khi đang hiện thông báo lỗi từ thao tác trước.
  useEffect(()=>{
    if(view!=='quiz'||left!==0||busy||autoSubmitted.current===quiz?.id)return;
    autoSubmitted.current=quiz?.id;
    void finish();
  },[view,left,busy,quiz]);
  const student=data?.student;
  const inExam=view==='quiz'&&quiz?.mode==='exam';
  useEffect(()=>{
    if(!inExam)return;
    function warn(event){event.preventDefault();event.returnValue=true;}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[inExam]);
  if(!data)return <><SiteHeader license={initialLicense}/><main className="vst-auth"><section className="vst-panel">
    {message?<><p role="alert" className="vst-alert">{message}</p>
      <button className="btn btn-primary" onClick={()=>window.location.reload()}>Thử lại</button> <a href="/">Trang chủ</a></>
      :<p role="status">Đang tải dữ liệu học tập…</p>}
  </section></main></>;
  if(auth||(!student&&view==='profile'))return <><SiteHeader license={initialLicense}/><div className="vst-auth">
    <section className="vst-panel">
      <h1>{register?'Tạo tài khoản':'Đăng nhập'}</h1><p>Đăng nhập để lưu tiến độ theo hạng bằng lái của bạn.</p>
      {message&&<div role="alert" className="vst-alert">{message}</div>}
      <form onSubmit={event=>{event.preventDefault();const fields=new FormData(event.currentTarget);
        void perform(async()=>{const signedIn=await api({action:register?'register':'login',email:fields.get('email'),password:fields.get('password')});
          if(afterLogin){window.location.assign(afterLogin);return;}
          await refresh();
          setData(initialLicense?await api(undefined,initialLicense):signedIn);setAuth(false);setView(initialView);});}}>
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
        <label>Mật khẩu<input name="password" type="password" autoComplete={register?'new-password':'current-password'} required minLength={minPasswordLength} maxLength={maxPasswordLength} aria-describedby="password-help"/></label>
        <small id="password-help">Mật khẩu cần ít nhất {minPasswordLength} ký tự.</small>
        <button className="btn btn-primary" disabled={busy}>{register?'Tạo tài khoản':'Đăng nhập'}</button>
        <button type="button" onClick={()=>{setRegister(!register);setMessage('');}}>{register?'Quay lại đăng nhập':'Tạo tài khoản'}</button>
        <button type="button" disabled={busy} onClick={()=>{if(view==='profile'){window.location.assign('/');return;}setAuth(false);setMessage('');}}>Tiếp tục với tư cách khách</button>
      </form>
    </section></div></>;
  const {stats,history,rules,sessions}=data;
  const license=student?.license??data?.license??initialLicense??'A1';
  const progress=stats.total?Math.round(100*stats.studied/stats.total):0;
  const descriptions=[`${stats.total} câu trong ngân hàng hạng ${license}`,`${stats.critical} câu cần trả lời đúng`,student?`${stats.wrong} câu đang cần ôn lại`:'Đăng nhập để lưu và ôn lại câu sai',`${rules[0]} câu · ${rules[1]} phút · đạt từ ${rules[2]} câu`];
  const q=quiz?.questions[index], response=q&&answers[q.number];
  return <div className="vst-shell">
    {inExam?<header className="site-header"><div className="site-bar exam-bar">
      <Brand onClick={event=>{event.preventDefault();if(!busy&&confirm('Nộp bài và xem kết quả trước khi rời bài thi?'))void finish();}}/>
      <h1>Thi thử hạng {license}</h1><strong>Câu {index+1}/{quiz.questions.length}</strong>
      <span className={`vst-timer${left<60?' urgent':''}`}><Timer size={18}/>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</span>
      <button className="btn btn-primary" disabled={busy} onClick={()=>{if(confirm(`Nộp bài với ${Object.keys(answers).length}/${quiz.questions.length} câu đã trả lời?`))void finish();}}>Nộp bài</button>
    </div></header>:<SiteHeader license={license} onLogin={()=>setAuth(true)}/>}
    <div className="vst-content">
      {!inExam&&<header className="vst-top">
        <div><h1>{view==='home'?(student?'Chào mừng bạn trở lại!':'Học Lái Xe VST – Ôn thi GPLX'):({practice:'Ôn tập',exam:'Thi thử',history:'Lịch sử thi',profile:'Hồ sơ học viên',quiz:quiz?.mode==='exam'?'Thi thử ngẫu nhiên':'Ôn tập theo mục tiêu',result:'Kết quả thi thử'})[view]}</h1><p>Lộ trình lý thuyết hạng {license}</p></div>
        <label className="vst-goal"><Target size={20}/><span>{initialLicense?'Hạng đang luyện':'Mục tiêu GPLX'}</span><select aria-label={initialLicense?'Hạng đang luyện':'Mục tiêu GPLX'} value={license} disabled={!data||busy||view==='quiz'} onChange={e=>{const license=e.target.value;
          if(initialView==='history'){window.location.assign(`/lich-su?hang=${license.toLowerCase()}`);return;}
          if(initialLicense){window.location.assign(`/${initialView==='exam'?'thi-thu':'hoc'}/${license.toLowerCase()}`);return;}
          void perform(async()=>{setData(await api({action:'goal',license}));});}}>
          {['A1','A','B','C','D'].map(h=><option key={h} value={h}>Hạng {h}</option>)}
        </select></label>
      </header>}
      <main className="vst-body">
        {message&&<div role="alert" className="vst-alert">{message}</div>}
        {data&&!student&&view==='home'&&<p className="vst-guest-note">Chế độ khách · Đăng nhập để lưu tiến độ và lịch sử thi.</p>}
        {student&&view==='home'&&<div className="vst-overview">
          <section className="vst-panel"><h2><BarChart3/>Tiến độ ôn tập</h2><p>Tổng quan theo hạng {license}</p><div className="vst-progress">
            <div className="vst-ring" style={{'--completion':`${progress}%`}}><div><strong>{progress}%</strong><span>Hoàn thành</span></div></div>
            <dl><div><dt>Số câu đã học</dt><dd>{stats.studied} / {stats.total}</dd></div><div><dt>Tỷ lệ đúng</dt><dd>{stats.accuracy}%</dd></div><div><dt>Buổi ôn tập</dt><dd>{sessions}</dd></div><div><dt>Câu cần ôn lại</dt><dd>{stats.wrong}</dd></div></dl>
          </div></section>
          <section className="vst-panel"><h2><TrendingUp/>Kết quả gần đây</h2><p>Điểm của tối đa 7 bài thi gần nhất</p><ResultsChart history={history}/></section>
        </div>}
        {['home','practice'].includes(view)&&<section aria-label="Chọn cách học" className={`vst-actions ${view}`}>
          {modes.map(([mode,title,Icon,color],i)=>(view==='home'||mode!=='exam')&&
            <button className={`vst-action ${color}`} key={mode} disabled={busy} onClick={()=>!student&&mode==='wrong'?setAuth(true):start(mode)}><Icon size={21}/><div><strong>{title}</strong><small>{descriptions[i]}</small></div><ChevronRight size={16}/></button>)}
        </section>}
        {view==='exam'&&<section className="vst-panel vst-exam">
          <h2>Đề thi thử ngẫu nhiên hạng {license}</h2>
          <dl>
            <div><dt>Số câu</dt><dd>{rules[0]} câu</dd></div>
            <div><dt>Thời gian</dt><dd>{rules[1]} phút</dd></div>
            <div><dt>Đạt từ</dt><dd>{rules[2]}/{rules[0]} câu</dd></div>
          </dl>
          <p><strong>Bạn phải trả lời đúng câu điểm liệt.</strong> Thời gian tính từ lúc bắt đầu làm bài.</p>
          <button className="btn btn-primary" disabled={busy} onClick={()=>start('exam')}><ClipboardCheck size={20} aria-hidden="true"/>{busy?'Đang tạo đề…':'Bắt đầu thi thử'}</button>
          <p>Đề luyện tập có một câu điểm liệt. Cơ cấu chủ đề chưa mô phỏng đề sát hạch chính thức.</p>
        </section>}
        {!student&&view==='history'&&<section className="vst-panel"><p>Đăng nhập để lưu và xem lịch sử thi.</p><button onClick={()=>setAuth(true)}>Đăng nhập</button></section>}
        {student&&['home','history'].includes(view)&&<section className="vst-panel"><div className="vst-row"><div><h2><History/>Lịch sử thi</h2><p>Kết quả thi thử hạng {license}</p></div>{view==='home'&&<button onClick={()=>show('history')}>Xem lịch sử</button>}</div>
          {history.length?<div className="vst-table" tabIndex={0} role="region" aria-label="Bảng lịch sử thi"><table><thead><tr><th>Ngày thi</th><th>Điểm</th><th>Kết quả</th><th>Thời gian</th><th>Chi tiết</th></tr></thead><tbody>
          {history.slice(0,view==='home'?5:100).map(item=><tr key={item.id}><td>{formatDate(item.completed_at)}</td><td>{item.score}/{item.total}</td><td><span className={`vst-badge${item.passed?'':' fail'}`}>{item.passed?'Đạt':'Chưa đạt'}</span></td><td>{Math.floor(item.seconds/60)} phút {item.seconds%60} giây</td><td><button disabled={busy} onClick={()=>perform(async()=>{setResult(await api({action:'review',id:item.id}));setView('result');})}>Xem lại</button></td></tr>)}
          </tbody></table></div>:<div className="vst-empty">Bạn chưa có bài thi thử cho hạng này.</div>}
        </section>}
        {student&&view==='profile'&&<ProfilePhoto email={student.email}/>}
        {student&&view==='profile'&&<section className="vst-panel"><h2><User/>Tài khoản</h2><p>{student.email}</p><p>Mục tiêu hiện tại: GPLX hạng {license}</p><button disabled={busy} onClick={()=>perform(async()=>{setData(await api({action:'logout'}));await refresh();setQuiz(null);setResult(null);setView('home');})}><LogOut size={16}/> Đăng xuất</button></section>}
        {view==='quiz'&&q&&<section className="vst-panel vst-quiz">
          {!inExam&&<div className="vst-row"><strong>Câu {index+1} / {quiz.questions.length} · Số {q.number}</strong></div>}
          <progress className="vst-quiz-progress" aria-label="Số câu đã trả lời" value={Object.keys(answers).length} max={quiz.questions.length}/>
          <p className="vst-quiz-count">Đã trả lời {Object.keys(answers).length} / {quiz.questions.length}{q.critical?' · Câu điểm liệt':''}</p>
          <h2 ref={question} tabIndex={-1}>{q.prompt}</h2>{q.image_url&&<img src={q.image_url} alt={`Hình minh họa câu ${q.number}`}/>}
          <fieldset disabled={busy||left===0||(quiz.mode!=='exam'&&Boolean(response))}><legend>Chọn một đáp án</legend>{q.choices.map((choice,i)=><label className={`vst-option${response?.correct===undefined?'':i===response.correct?' is-correct':i===response.choice?' is-wrong':''}`} key={i}><input type="radio" name={`q-${q.number}`} checked={response?.choice===i} onChange={()=>perform(async()=>{
            const saved=!student&&quiz.mode==='exam'?{choice:i}:await api({action:'answer',id:quiz.id,number:q.number,choice:i});
            setAnswers(old=>({...old,[q.number]:saved}));
          })}/>{choice}</label>)}</fieldset>
          {response?.correct!==undefined&&<p role="status" className={`vst-feedback${response.correct===response.choice?'':' wrong'}`}><strong>{response.correct===response.choice?'Đúng.':'Chưa đúng.'}</strong> Đáp án: {q.choices[response.correct]}</p>}
          <div className="vst-controls">
            <button disabled={busy||index===0} onClick={()=>setIndex(index-1)}>Câu trước</button>
            <button disabled={busy||index===quiz.questions.length-1} onClick={()=>setIndex(index+1)}>Câu sau</button>
            {!inExam&&<button className="btn btn-primary" disabled={busy} onClick={()=>show(initialView)}>Kết thúc ôn tập</button>}
          </div>
        </section>}
        {view==='result'&&result&&<section className="vst-panel vst-quiz"><h2>{result.score}/{result.questions.length} <span className={`vst-badge${result.passed?'':' fail'}`}>{result.passed?'Đạt':'Chưa đạt'}</span></h2><p>Hạng {result.license}</p>
          <ol>{result.questions.map(item=><li key={item.number} className={result.answers[item.number]===item.correct_index?'is-correct':'is-wrong'}><strong>{item.prompt}</strong>{item.image_url&&<img src={item.image_url} alt={`Hình câu ${item.number}`} loading="lazy"/>}<p>Bạn chọn: {item.choices[result.answers[item.number]]??'Chưa trả lời'}<br/>Đáp án: {item.choices[item.correct_index]}{item.critical?' (điểm liệt)':''}</p></li>)}</ol>
          <button onClick={()=>student?window.location.assign(`/lich-su?hang=${result.license.toLowerCase()}`):show(initialView)}>{student?'Về lịch sử thi':'Quay lại khu luyện tập'}</button>
        </section>}
      </main>
    </div>
  </div>;
}

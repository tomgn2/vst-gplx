import {useState} from 'react';

export const states={
  ready:['Đạt mục tiêu','#16803c'],
  learning:['Đang học','#2563eb'],
  help:['Cần hỗ trợ','#dd720c'],
  idle:['Ít hoạt động','#b42318'],
  new:['Chưa học','#94a39c'],
  pending:['Chờ duyệt','#7854a6']
};
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
export const shortDate=d=>d.slice(0,10).split('-').reverse().slice(0,2).join('/');
export function classify(m){
  if(m.status==='pending')return 'pending';
  if(!m.studied&&!m.exams)return 'new';
  if(m.studied===m.total&&m.accuracy>=90&&m.critical_ok===m.critical_total&&m.exams>=5&&m.passed/m.exams>=.8)return 'ready';
  if(m.critical_wrong||m.exams>=3&&m.passed/m.exams<.5)return 'help';
  if(Date.parse(today())-Date.parse(m.last_day||m.approved_at)>=3*86400000)return 'idle';
  return 'learning';
}

function series(active,period){
  const end=today();
  const start=active.reduce((d,m)=>m.approved_at<d?m.approved_at:d,end);
  const first=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(start));
  const n=period||Math.max(1,(Date.parse(end)-Date.parse(first))/86400000+1);
  const days=Array.from({length:n},(_,i)=>({
    date:new Date(Date.parse(end)-(n-i-1)*86400000).toISOString().slice(0,10),
    study:0,exam:0,passed:0,critical:0,failed:0
  }));
  const map=new Map(days.map(d=>[d.date,d]));
  for(const m of active)for(const item of m.days){
    const d=map.get(item.day);
    if(!d)continue;
    d.study+=Number(item.study);d.exam+=Number(item.exams>0);
    d.passed+=item.passed;d.critical+=item.critical;d.failed+=item.exams-item.passed-item.critical;
  }
  return days;
}

export function Lines({days,tracks,limit=0}){
  const [hover,setHover]=useState(null);
  const top=Math.max(4,limit,...days.flatMap(d=>tracks.map(([k])=>d[k])));
  const x=i=>days.length===1?260:29+i*465/(days.length-1);
  const y=v=>148-v*130/top;
  const index=Math.min(hover??days.length-1,days.length-1);
  const step=Math.ceil(days.length/7);
  return <>
    <svg className="md-lines" viewBox="0 0 520 177" role="img" aria-label={tracks.map(t=>t[1]).join(', ')}>
      {Array.from({length:5},(_,i)=>Math.round(i*top/4)).map(t=><g key={t}>
        <line x1="29" y1={y(t)} x2="495" y2={y(t)} stroke="var(--line)"/>
        <text x="21" y={y(t)+4} textAnchor="end">{t}</text>
      </g>)}
      {days.map((d,i)=>i%step===0&&<text key={i} x={x(i)} y="170" textAnchor="middle">{d.date}</text>)}
      <line x1={x(index)} x2={x(index)} y1="12" y2="148" stroke="var(--line-strong)" strokeDasharray="3 4"/>
      {tracks.map(([key,label,color],j)=><g key={key} stroke={color}>
        <polyline fill="none" strokeWidth="2.5" strokeDasharray={j?'6 3':undefined} points={days.map((d,i)=>`${x(i)},${y(d[key])}`).join(' ')}/>
        {days.map((d,i)=>(days.length<=10||i===index)&&<circle key={i} cx={x(i)} cy={y(d[key])} r={i===index?5:3} fill="white" strokeWidth="2"/>)}
      </g>)}
      {days.map((d,i)=><rect key={i} x={x(i)-233/Math.max(1,days.length-1)} width={466/Math.max(1,days.length-1)} height="160" fill="transparent" onPointerMove={()=>setHover(i)} onPointerDown={()=>setHover(i)}/>)}
    </svg>
    <div className="md-legend"><strong>{days[index].date}</strong>{tracks.map(([key,label,color])=><span key={key}><i style={{background:color}}/>{label}: <b>{days[index][key]}</b></span>)}</div>
    {days.length>1&&<input type="range" aria-label="Chọn mốc trên biểu đồ" aria-valuetext={days[index].date} min={0} max={days.length-1} value={index} onChange={e=>setHover(+e.target.value)}/>}
  </>;
}

export default function Charts({active,filter,reports}){
  const [period,setPeriod]=useState(7);
  const days=series(active,period);
  const counts=Object.keys(states).filter(k=>k!=='pending').map(k=>[k,active.filter(m=>m.state===k).length]);
  let offset=0;
  const bands=[['Hoàn thành',100],['75 – <100%',75],['50 – <75%',50],['25 – <50%',25],['Dưới 25%',.001],['Chưa bắt đầu',0]];
  const outcome=[['passed','Đạt','#16803c'],['failed','Thiếu điểm','#dd720c'],['critical','Sai điểm liệt','#b42318']];
  const max=Math.max(1,...days.map(d=>d.passed+d.failed+d.critical));
  return <div className="md-charts">
    <section>
      <div className="md-row"><h2>{reports?'Kết quả thi thử':'Hoạt động học tập'}</h2>
        <select aria-label="Khoảng thời gian biểu đồ" value={period} onChange={e=>setPeriod(+e.target.value)}>
          <option value={7}>7 ngày qua</option><option value={30}>30 ngày qua</option><option value={0}>Toàn khóa</option>
        </select>
      </div>
      {reports?<><div className="md-columns">{days.map((d,i)=><div key={d.date} title={`${d.date}: ${outcome.map(([k,l])=>`${l} ${d[k]}`).join(', ')}`}>
        {outcome.map(([k,l,c])=><span key={k} style={{height:`${100*d[k]/max}%`,background:c}}/>)}
        {i%Math.ceil(days.length/6)===0&&<small>{shortDate(d.date)}</small>}
      </div>)}</div>
      <div className="md-legend">{outcome.map(([k,l,c])=><span key={k}><i style={{background:c}}/>{l}: {days.reduce((s,d)=>s+d[k],0)}</span>)}</div></>
      :<Lines key={period} days={days.map(d=>({...d,date:shortDate(d.date)}))} tracks={[['study','Ôn tập','#16803c'],['exam','Thi thử','#ed720a']]}/>}
      <small>{reports?'Đề sai điểm liệt được xếp riêng, kể cả khi thiếu điểm.':'Số học viên theo ngày bắt đầu buổi ôn có trả lời hoặc ngày nộp đề.'}</small>
    </section>
    <section>
      <h2>{reports?'Phân bố tiến độ':'Tình trạng học viên'}</h2>
      {reports?bands.map(([label,min],i)=>{
        const count=active.filter(m=>m.progress>=min&&(!i||m.progress<bands[i-1][1])).length;
        return <div className="md-band" key={label}>{label}<progress value={count} max={active.length||1}/><b>{count}</b></div>;
      }):<div className="md-breakdown">
        <div className="md-ring"><svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" stroke="var(--line)"/>
          {counts.map(([key,n])=>{
            const size=n*100/(active.length||1),start=offset;offset+=size;
            return n>0&&<circle key={key} cx="60" cy="60" r="50" pathLength="100" stroke={states[key][1]} strokeDasharray={`${size} ${100-size}`} strokeDashoffset={-start} onClick={()=>filter(key)}/>;
          })}
        </svg><div><b>{active.length}</b>học viên</div></div>
        <div>{counts.map(([key,n])=><button key={key} onClick={()=>filter(key)}><i style={{background:states[key][1]}}/>{states[key][0]}<b>{n}</b></button>)}</div>
      </div>}
      {!reports&&<details><summary>Cách phân loại</summary>Đạt mục tiêu khi hoàn thành ngân hàng, đúng từ 90%, đúng hết câu điểm liệt và đạt từ 80% trong ít nhất 5 đề. Cần hỗ trợ nếu còn sai điểm liệt hoặc đạt dưới 50% từ 3 đề. Ít hoạt động nếu đã học nhưng không có buổi học hoặc đề mới trong 3 ngày. Đây là tiêu chí nội bộ.</details>}
    </section>
  </div>;
}

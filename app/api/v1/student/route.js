import {createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {cookies} from 'next/headers';
import {account,cookieName,hash,pool,secure} from '../../../../lib/student-session';
import {minPasswordLength,maxPasswordLength} from '../../../../lib/password-policy';
const derive = promisify(scrypt);
const rules = {A1:[25,19,22], A:[25,19,23], B:[30,20,27], C:[40,24,36], D:[45,26,41]};
const modes = ['all','critical','wrong','exam'];
const guestKey=randomBytes(32);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=400) => json({error:message},status);

async function dashboard(student) {
  const params=[student.license,student.id];
  const stats=(await pool.query(`WITH bank AS (SELECT l.bank_version FROM question_licenses l
      JOIN question_banks b ON b.version=l.bank_version WHERE l.license=$1
      ORDER BY b.effective_from DESC NULLS LAST,b.version DESC LIMIT 1)
    SELECT count(*)::int AS total, count(*) FILTER (WHERE q.critical)::int AS critical,
      count(p.number)::int AS studied, count(*) FILTER (WHERE p.last_correct=false)::int AS wrong,
      coalesce(round(100.0*sum(p.correct_count)/nullif(sum(p.answer_count),0)),0)::int AS accuracy
    FROM question_licenses l JOIN bank b USING(bank_version)
    JOIN questions q USING(bank_version,number)
    LEFT JOIN student_progress p ON p.student_id=$2 AND p.license=l.license
      AND p.bank_version=l.bank_version AND p.number=l.number WHERE l.license=$1`,params)).rows[0];
  const history=(await pool.query(`SELECT id,completed_at,score,passed,cardinality(numbers) AS total,
    floor(extract(epoch FROM completed_at-started_at))::int AS seconds
    FROM student_runs WHERE license=$1 AND student_id=$2 AND mode='exam' AND completed_at IS NOT NULL
    ORDER BY completed_at DESC LIMIT 100`,params)).rows;
  const sessions=(await pool.query(`SELECT count(*)::int AS sessions FROM student_runs
    WHERE license=$1 AND student_id=$2 AND answers<>'{}' AND mode<>'exam'`,params)).rows[0].sessions;
  return {student:{email:student.email,license:student.license},stats,history,sessions,rules:rules[student.license]};
}
async function guestDashboard(license='A1') {
  const {rows:[stats]}=await pool.query(`WITH bank AS (SELECT l.bank_version FROM question_licenses l
    JOIN question_banks b ON b.version=l.bank_version WHERE l.license=$1
    ORDER BY b.effective_from DESC NULLS LAST,b.version DESC LIMIT 1)
    SELECT count(*)::int AS total,count(*) FILTER (WHERE q.critical)::int AS critical
    FROM question_licenses l JOIN bank b USING(bank_version)
    JOIN questions q USING(bank_version,number) WHERE l.license=$1`,[license]);
  return {student:null,license,stats:{...stats,studied:0,wrong:0,accuracy:0},history:[],sessions:0,rules:rules[license]};
}
export async function GET(request) {
  if (!pool) return error('Bản dev chưa được cấu hình.',503);
  try {
    const student=await account(await cookies());
    const requested=new URL(request.url).searchParams.get('license');
    const license=Object.hasOwn(rules,requested)?requested:student?.license;
    return json(student?await dashboard({...student,license}):await guestDashboard(license));
  } catch { return error('Không tải được dữ liệu học tập.',503); }
}
async function authenticate(body,jar) {
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const password=body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||
      typeof password!=='string'||password.length<minPasswordLength||password.length>maxPasswordLength)
    return error(`Nhập email hợp lệ và mật khẩu từ ${minPasswordLength} đến ${maxPasswordLength} ký tự.`);
  let student;
  if(body.action==='register') {
    const salt=randomBytes(16).toString('hex');
    const digest=await derive(password,salt,64);
    student=(await pool.query(`INSERT INTO student_accounts (id,email,password_hash) VALUES ($1,$2,$3)
      ON CONFLICT (email) DO NOTHING RETURNING id,email,license`,[randomUUID(),email,`${salt}:${digest.toString('hex')}`])).rows[0];
    if(!student)return error('Email đã có tài khoản.',409);
  } else {
    student=(await pool.query('SELECT * FROM student_accounts WHERE email=$1',[email])).rows[0];
    const [salt,digest]=(student?.password_hash||`${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
    if(!timingSafeEqual(await derive(password,salt,64),Buffer.from(digest,'hex'))||!student) return error('Email hoặc mật khẩu không đúng.',401);
  }
  const token=randomBytes(32).toString('hex');
  await pool.query(`INSERT INTO student_sessions VALUES ($1,$2,now()+interval '7 days')`,[hash(token),student.id]);
  jar.set(cookieName,token,{httpOnly:true,sameSite:'strict',secure,path:'/',maxAge:604800});
  return json(await dashboard(student));
}
async function start(student,mode) {
  const rows=(await pool.query(`WITH bank AS (SELECT l.bank_version FROM question_licenses l
      JOIN question_banks b ON b.version=l.bank_version WHERE l.license=$1
      ORDER BY b.effective_from DESC NULLS LAST,b.version DESC LIMIT 1)
    SELECT q.bank_version,q.number,q.prompt,q.choices,q.critical,q.image_url
    FROM question_licenses l JOIN bank b USING(bank_version) JOIN questions q USING(bank_version,number)
    LEFT JOIN student_progress p ON p.student_id=$2 AND p.license=l.license
      AND p.bank_version=l.bank_version AND p.number=l.number
    WHERE l.license=$1 AND ($3<>'critical' OR q.critical) AND ($3<>'wrong' OR p.last_correct=false)
    ORDER BY CASE WHEN $3='exam' THEN random() ELSE q.number END`,[student.license,student.id,mode])).rows;
  if(!rows.length)return error(mode==='wrong'?'Bạn chưa có câu sai cần ôn.':'Chưa có câu hỏi cho hạng này.',404);
  const [size,minutes]=rules[student.license];
  let selected=rows;
  if(mode==='exam'){
    const critical=rows.find(q=>q.critical);
    selected=[...rows.filter(q=>!q.critical).slice(0,size-1),critical].filter(Boolean);
    if(!critical||selected.length!==size)return error('Ngân hàng chưa đủ câu để tạo đề.',409);
    const position=Math.floor(Math.random()*size);
    [selected[position],selected[size-1]]=[selected[size-1],selected[position]];
  }
  if(!student.id){
    const deadline=mode==='exam'?Date.now()+minutes*60000:null;
    const payload=Buffer.from(JSON.stringify({mode,license:student.license,bank:rows[0].bank_version,
      numbers:selected.map(q=>q.number),until:Date.now()+3600000,deadline})).toString('base64url');
    const token=`${payload}.${createHmac('sha256',guestKey).update(payload).digest('base64url')}`;
    return json({id:token,mode,license:student.license,expiresAt:deadline&&new Date(deadline),
      remaining:deadline&&minutes*60,
      questions:selected.map(({bank_version,critical,...q})=>({...q,critical:mode==='exam'?undefined:critical}))});
  }
  const id=randomUUID();
  const {rows:[run]}=await pool.query(`INSERT INTO student_runs (id,student_id,license,bank_version,mode,numbers,expires_at)
    VALUES ($1,$2,$3,$4,$5,$6,CASE WHEN $5='exam' THEN now()+make_interval(mins=>$7) END)
    RETURNING expires_at,ceil(extract(epoch FROM expires_at-now()))::int AS remaining`,
    [id,student.id,student.license,rows[0].bank_version,mode,selected.map(q=>q.number),minutes]);
  return json({id,mode,license:student.license,expiresAt:run.expires_at,remaining:run.remaining,
    questions:selected.map(({bank_version,critical,...q})=>({...q,critical:mode==='exam'?undefined:critical}))});
}
async function guestAction(body) {
  if(typeof body.id!=='string'||body.id.length>6000)return error('Bài làm không hợp lệ.');
  const [payload,signature,extra]=body.id.split('.');
  if(!signature||extra!==undefined)return error('Bài làm không hợp lệ.');
  const actual=Buffer.from(signature,'base64url');
  const expected=createHmac('sha256',guestKey).update(payload).digest();
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return error('Phiên ôn tập đã hết. Hãy bắt đầu lại.',409);
  const run=JSON.parse(Buffer.from(payload,'base64url').toString());
  if(Date.now()>run.until)return error('Phiên ôn tập đã hết. Hãy bắt đầu lại.',409);
  if(body.action==='answer'&&run.mode!=='exam'){
    if(!run.numbers.includes(body.number)||!Number.isInteger(body.choice)||body.choice<0)return error('Câu trả lời không hợp lệ.');
    const {rows:[q]}=await pool.query(`SELECT correct_index,jsonb_array_length(choices) AS count
      FROM questions WHERE bank_version=$1 AND number=$2`,[run.bank,body.number]);
    if(body.choice>=q.count)return error('Lựa chọn không hợp lệ.');
    return json({choice:body.choice,correct:q.correct_index});
  }
  if(body.action!=='finish'||run.mode!=='exam')return error('Thao tác không hợp lệ.');
  // Bài thi của khách chỉ gửi đáp án khi nộp, nên giới hạn thời gian phải kiểm tra tại đây (cho phép trễ mạng 60 giây).
  if(!Number.isFinite(run.deadline)||Date.now()>run.deadline+60000)return error('Đã quá thời gian làm bài. Hãy bắt đầu đề mới.',409);
  const {rows:questions}=await pool.query(`SELECT number,prompt,choices,correct_index,critical,image_url
    FROM questions WHERE bank_version=$1 AND number=ANY($2)
    ORDER BY array_position($2,number)`,[run.bank,run.numbers]);
  const answers={};
  for(const q of questions){
    const choice=body.answers?.[q.number];
    if(Number.isInteger(choice)&&choice>=0&&choice<q.choices.length)answers[q.number]=choice;
  }
  const score=questions.filter(q=>answers[q.number]===q.correct_index).length;
  const passed=score>=rules[run.license][2]&&questions.every(q=>!q.critical||answers[q.number]===q.correct_index);
  return json({score,passed,license:run.license,questions,answers});
}
async function record(client,run,number,correct) {
  await client.query(`INSERT INTO student_progress VALUES ($1,$2,$3,$4,$5,1,$6)
    ON CONFLICT (student_id,bank_version,number,license) DO UPDATE SET
    correct_count=student_progress.correct_count+excluded.correct_count,
    answer_count=student_progress.answer_count+1,last_correct=excluded.last_correct`,
    [run.student_id,run.bank_version,number,run.license,Number(correct),correct]);
}
async function runAction(student,body) {
  if(typeof body.id!=='string'||!uuid.test(body.id))return error('Mã bài làm không hợp lệ.');
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const run=(await client.query(`SELECT *, coalesce(now()>=expires_at,false) AS expired
      FROM student_runs WHERE id=$1 AND student_id=$2 FOR UPDATE`,[body.id,student.id])).rows[0];
    if(!run)return error('Không tìm thấy bài làm.',404);
    if(body.action==='answer'){
      const {number,choice}=body;
      if(run.completed_at||run.expired)return error('Bài làm đã kết thúc.',409);
      if(!run.numbers.includes(number)||!Number.isInteger(choice)||choice<0)return error('Câu trả lời không hợp lệ.');
      const q=(await client.query(`SELECT correct_index,jsonb_array_length(choices) AS count
        FROM questions WHERE bank_version=$1 AND number=$2`,[run.bank_version,number])).rows[0];
      if(choice>=q.count)return error('Lựa chọn không hợp lệ.');
      const previous=run.answers[number];
      if(run.mode!=='exam'&&previous!==undefined)return json({choice:previous,correct:q.correct_index});
      await client.query(`UPDATE student_runs SET answers=answers||$2::jsonb WHERE id=$1`,[run.id,JSON.stringify({[number]:choice})]);
      if(run.mode!=='exam')await record(client,run,number,choice===q.correct_index);
      await client.query('COMMIT');
      return json({choice,correct:run.mode==='exam'?undefined:q.correct_index});
    }
    if(run.mode!=='exam'||(body.action==='review'&&!run.completed_at))return error('Chưa có kết quả thi.',409);
    const questions=(await client.query(`SELECT number,prompt,choices,correct_index,critical,image_url
      FROM questions WHERE bank_version=$1 AND number=ANY($2)
      ORDER BY array_position($2,number)`,[run.bank_version,run.numbers])).rows;
    const score=questions.filter(q=>run.answers[q.number]===q.correct_index).length;
    const passed=score>=rules[run.license][2]&&questions.every(q=>!q.critical||run.answers[q.number]===q.correct_index);
    if(!run.completed_at){
      for(const q of questions)if(run.answers[q.number]!==undefined)await record(client,run,q.number,run.answers[q.number]===q.correct_index);
      await client.query(`UPDATE student_runs SET completed_at=least(now(),expires_at),score=$2,passed=$3 WHERE id=$1`,
        [run.id,score,passed]);
    }
    await client.query('COMMIT');
    return json({score:run.score??score,passed:run.passed??passed,license:run.license,
      questions,answers:run.answers});
  }finally{
    try{await client.query('ROLLBACK');}finally{client.release();}
  }
}
export async function POST(request) {
  if(!pool)return error('Bản dev chưa được cấu hình.',503);
  const body=await request.json().catch(()=>null);
  if(!body)return error('Yêu cầu không hợp lệ.');
  const jar=await cookies();
  try{
    if(['login','register'].includes(body.action))return await authenticate(body,jar);
    const student=await account(jar);
    if(!student){
      const license=Object.hasOwn(rules,body.license)?body.license:'A1';
      if(body.action==='goal')return json(await guestDashboard(license));
      if(body.action==='start'&&['all','critical','exam'].includes(body.mode))return await start({id:null,license},body.mode);
      if(['answer','finish'].includes(body.action))return await guestAction(body);
      return error('Đăng nhập để dùng tính năng này.',401);
    }
    if(body.action==='logout'){
      await pool.query('DELETE FROM student_sessions WHERE token_hash=$1',[hash(jar.get(cookieName).value)]);
      jar.set(cookieName,'',{httpOnly:true,sameSite:'strict',secure,path:'/',maxAge:0});
      return json(await guestDashboard(student.license));
    }
    if(body.action==='goal'&&Object.hasOwn(rules,body.license)){
      await pool.query('UPDATE student_accounts SET license=$1 WHERE id=$2',[body.license,student.id]);
      return json(await dashboard({...student,license:body.license}));
    }
    if(body.action==='start'&&modes.includes(body.mode)){
      const license=Object.hasOwn(rules,body.license)?body.license:student.license;
      return await start({...student,license},body.mode);
    }
    if(['answer','finish','review'].includes(body.action))return await runAction(student,body);
    return error('Thao tác không hợp lệ.');
  }catch(e){console.error('Student API:',e.code||e.name);return error('Không xử lý được yêu cầu. Vui lòng thử lại.',503);}
}

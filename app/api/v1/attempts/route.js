import pg from 'pg';
import {bankVersion, grade, licenses, questions} from '../../../../lib/demo';
const pool = process.env.DATABASE_URL ? new pg.Pool({connectionString:process.env.DATABASE_URL}) : null;
// Only synthetic demo records. Do not use these endpoints for real students without authentication.
export async function POST(request) {
  if (process.env.STUDENT_DEV === '1' || process.env.STUDENT_HTTPS === '1') return new Response(null,{status:404});
  const body = await request.json().catch(()=>null);
  if (!body || !['practice','exam'].includes(body.mode) || !licenses.includes(body.license)
    || !Array.isArray(body.answers) || body.answers.length !== questions.length
    || !body.answers.every((a,i)=>a === null || (Number.isInteger(a) && a >= 0 && a < questions[i].options.length))) {
    return Response.json({error:'Bài làm không hợp lệ.'},{status:400});
  }
  const result = grade(body.answers);
  if (!pool) return Response.json({...result,persisted:false});
  try {
    await pool.query(`INSERT INTO attempts (learner_id,mode,license,bank_version,answers,score,total)
      VALUES ('demo',$1,$2,$3,$4,$5,$6)`,[body.mode,body.license,bankVersion,JSON.stringify(body.answers),result.score,result.total]);
    return Response.json({...result,persisted:true},{status:201});
  } catch {
    return Response.json({error:'Chưa lưu được bài làm.'},{status:503});
  }
}
export async function GET() {
  if (process.env.STUDENT_DEV === '1' || process.env.STUDENT_HTTPS === '1') return new Response(null,{status:404});
  if (!pool) return Response.json({rows:[],connected:false});
  try {
    const {rows} = await pool.query(`SELECT l.name, s.name AS school, r.name AS region,
      count(*) FILTER (WHERE a.mode='practice')::int AS practice,
      count(*) FILTER (WHERE a.mode='exam')::int AS exams,
      round(avg(100.0*a.score/a.total) FILTER (WHERE a.mode='exam'))::int AS average
      FROM learners l JOIN schools s ON s.id=l.school_id JOIN regions r ON r.id=s.region_id
      LEFT JOIN attempts a ON a.learner_id=l.id WHERE l.id='demo' GROUP BY l.name,s.name,r.name`);
    return Response.json({rows,connected:true});
  } catch {
    return Response.json({error:'Không đọc được báo cáo.'},{status:503});
  }
}

import {createHash} from 'node:crypto';
import pg from 'pg';

export const secure=process.env.STUDENT_HTTPS==='1';
const demo=process.env.STUDENT_DEV==='1'&&process.env.VST_DEMO_DB==='1';
export const pool=(process.env.STUDENT_DEV==='1'||secure)&&process.env.DATABASE_URL
  ? demo ? (globalThis.vstDemoPool??=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1}))
    :new pg.Pool({connectionString:process.env.DATABASE_URL})
  :null;
export const cookieName=secure?'__Host-vst_student':'vst_student_dev';
export const hash=value=>createHash('sha256').update(value).digest('hex');

export async function account(jar){
  const token=jar.get(cookieName)?.value;
  if(!token)return null;
  return (await pool.query(`SELECT a.id,a.email,a.license FROM student_accounts a
    JOIN student_sessions s ON s.student_id=a.id WHERE s.token_hash=$1 AND s.expires_at>now()`,[hash(token)])).rows[0];
}

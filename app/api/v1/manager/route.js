import {cookies} from 'next/headers';
import {account,pool} from '../../../../lib/student-session';
import {grades} from '../../../../lib/gplx';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const inviteCode=/^(?:[A-HJ-NP-Z2-9]{4}|[A-F0-9]{32})$/;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const error=(message,status=400)=>json({error:message},status);
const text=value=>typeof value==='string'?value.trim():'';
const managerScope=`FROM training_members m JOIN training_classes c ON c.id=m.class_id
  WHERE c.manager_id=$1 AND c.id=$2`;
const examScope=`JOIN student_runs r ON r.student_id=m.student_id AND r.license=c.license
  AND r.started_at>=m.approved_at AND r.mode='exam' AND r.completed_at IS NOT NULL`;

export async function GET(request){
  if(!pool)return error('Chưa cấu hình cơ sở dữ liệu.',503);
  const params=new URL(request.url).searchParams;
  const code=text(params.get('invite')).toUpperCase();
  const classId=params.get('class');
  const studentId=params.get('student');
  const examId=params.get('exam');
  if([classId,studentId,examId].some(id=>id!==null&&!uuid.test(id)))return error('Mã không hợp lệ.');
  try{
    if(code){
      if(!inviteCode.test(code))return error('Mã mời không hợp lệ.');
      const {rows}=await pool.query(`SELECT c.name,c.license,c.exam_date,c.invite_code,a.display_name AS manager
        FROM training_classes c JOIN manager_accounts a ON a.account_id=c.manager_id
        WHERE c.open AND ($1 IN (c.invite_code,a.invite_code,c.legacy_code,a.legacy_code)) ORDER BY c.name`,[code]);
      return json({classes:rows,signedIn:Boolean(await account(await cookies()))});
    }
    const user=await account(await cookies());
    if(!user)return error('Đăng nhập để tiếp tục.',401);
    if(!classId){
      const {rows:[manager]}=await pool.query('SELECT display_name,invite_code FROM manager_accounts WHERE account_id=$1',[user.id]);
      const {rows:memberships}=await pool.query(`SELECT c.id,c.name,c.license,c.exam_date,m.status,m.reminder,a.display_name AS manager
        FROM training_members m JOIN training_classes c ON c.id=m.class_id
        JOIN manager_accounts a ON a.account_id=c.manager_id WHERE m.student_id=$1 ORDER BY c.name`,[user.id]);
      const classes=manager?(await pool.query(`SELECT c.*,count(*) FILTER(WHERE m.status='active')::int AS active,
        count(*) FILTER(WHERE m.status='pending')::int AS pending FROM training_classes c
        LEFT JOIN training_members m ON m.class_id=c.id WHERE c.manager_id=$1 GROUP BY c.id ORDER BY c.name`,[user.id])).rows:[];
      return json({manager:manager??null,memberships,classes});
    }
    const {rows:[course]}=await pool.query(`SELECT * FROM training_classes WHERE manager_id=$1 AND id=$2`,[user.id,classId]);
    if(!course)return error('Không tìm thấy lớp.',404);
    const scope=[user.id,classId];
    if(examId){
      if(!studentId)return error('Thiếu mã học viên.');
      const {rows:[exam]}=await pool.query(`SELECT r.score,r.passed,r.answers,r.numbers,r.bank_version,r.completed_at
        FROM training_members m JOIN training_classes c ON c.id=m.class_id ${examScope}
        WHERE c.manager_id=$1 AND c.id=$2 AND m.student_id=$3 AND m.status='active' AND r.id=$4`,[...scope,studentId,examId]);
      if(!exam)return error('Không tìm thấy bài thi.',404);
      const {rows:questions}=await pool.query(`SELECT number,prompt,choices,correct_index,critical,image_url
        FROM questions WHERE bank_version=$1 AND number=ANY($2) ORDER BY array_position($2,number)`,[exam.bank_version,exam.numbers]);
      return json({exam,questions});
    }
    if(studentId){
      const {rows:exams}=await pool.query(`SELECT r.id,r.score,r.passed,r.completed_at,cardinality(r.numbers) AS total,
        floor(extract(epoch FROM r.completed_at-r.started_at))::int AS seconds
        FROM training_members m JOIN training_classes c ON c.id=m.class_id ${examScope}
        WHERE c.manager_id=$1 AND c.id=$2 AND m.student_id=$3 AND m.status='active'
        ORDER BY r.completed_at DESC`,[...scope,studentId]);
      return json({exams});
    }
    const {rows:members}=await pool.query(`SELECT m.student_id,m.display_name,m.status,m.consented_at,m.approved_at,
      p.total,p.studied,p.accuracy,p.wrong,p.critical_wrong,p.critical_total,p.critical_ok,
      e.exams,e.passed,e.average,e.last_day,e.days,m.manager_note,m.reminder
      FROM training_members m JOIN training_classes c ON c.id=m.class_id
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS total,count(s.number)::int AS studied,
          count(*) FILTER(WHERE NOT s.last_correct)::int AS wrong,
          count(*) FILTER(WHERE q.critical AND NOT s.last_correct)::int AS critical_wrong,
          count(*) FILTER(WHERE q.critical)::int AS critical_total,
          count(*) FILTER(WHERE q.critical AND s.last_correct)::int AS critical_ok,
          round(100.0*sum(s.correct_count)/nullif(sum(s.answer_count),0))::int AS accuracy
        FROM question_licenses l JOIN questions q USING(bank_version,number)
        LEFT JOIN student_progress s ON s.student_id=m.student_id AND s.license=l.license
          AND s.bank_version=l.bank_version AND s.number=l.number
        WHERE l.license=c.license AND l.bank_version=(
          SELECT l2.bank_version FROM question_licenses l2 JOIN question_banks b ON b.version=l2.bank_version
          WHERE l2.license=c.license ORDER BY b.effective_from DESC NULLS LAST,b.version DESC LIMIT 1)
      ) p ON m.status='active'
      LEFT JOIN LATERAL (
        SELECT coalesce(sum(n),0)::int AS exams,coalesce(sum(ok),0)::int AS passed,
          round(sum(points)/nullif(sum(n),0),1)::float AS average,max(day)::text AS last_day,
          coalesce(json_agg(json_build_object('day',day,'study',study,'exams',n,'passed',ok,'critical',critical)), '[]') AS days
        FROM (
          SELECT (CASE WHEN r.mode='exam' THEN r.completed_at ELSE r.started_at END AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,
            bool_or(r.mode<>'exam') AS study,count(*) FILTER(WHERE r.mode='exam') AS n,
            count(*) FILTER(WHERE r.mode='exam' AND r.passed) AS ok,
            sum(r.score) FILTER(WHERE r.mode='exam') AS points,
            count(*) FILTER(WHERE r.mode='exam' AND NOT r.passed AND EXISTS (
              SELECT 1 FROM questions q WHERE q.bank_version=r.bank_version AND q.number=ANY(r.numbers)
              AND q.critical AND (r.answers->>q.number::text)::int IS DISTINCT FROM q.correct_index)) AS critical
          FROM student_runs r WHERE r.student_id=m.student_id AND r.license=c.license AND r.started_at>=m.approved_at
            AND ((r.mode='exam' AND r.completed_at IS NOT NULL) OR (r.mode<>'exam' AND r.answers<>'{}'))
          GROUP BY 1
        ) daily
      ) e ON m.status='active'
      WHERE c.manager_id=$1 AND c.id=$2 AND m.status IN ('pending','active')
      ORDER BY (m.status='pending') DESC,m.display_name`,scope);
    return json({course,members});
  }catch(e){console.error('Manager read:',e.code||e.name);return error('Không tải được dữ liệu quản lý.',503);}
}

export async function POST(request){
  if(!pool)return error('Chưa cấu hình cơ sở dữ liệu.',503);
  if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))
    return error('Yêu cầu không hợp lệ.',403);
  const body=await request.json().catch(()=>null);
  if(!body)return error('Yêu cầu không hợp lệ.');
  try{
    const user=await account(await cookies());
    if(!user)return error('Đăng nhập để tiếp tục.',401);
    const {action,classId,studentId}=body;
    const name=text(body.name);
    let result;
    if(action==='create'){
      const license=text(body.license);
      const date=text(body.examDate);
      if(!name||name.length>100||!Object.hasOwn(grades,license.toLowerCase())||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)))
        return error('Kiểm tra tên lớp, hạng và ngày thi.');
      result=await pool.query(`INSERT INTO training_classes(manager_id,name,license,exam_date)
        SELECT account_id,$2,$3,$4 FROM manager_accounts WHERE account_id=$1 RETURNING id`,
        [user.id,name,license.toUpperCase(),date||null]);
    }else if(action==='join'){
      const code=text(body.code).toUpperCase();
      if(!inviteCode.test(code)||!name||name.length>100||body.consent!==true)
        return error('Nhập mã lớp, họ tên và xác nhận chia sẻ.');
      result=await pool.query(`INSERT INTO training_members(class_id,student_id,display_name,status)
        SELECT id,$1,$2,'pending' FROM training_classes WHERE open AND (invite_code=$3 OR legacy_code=$3)
        ON CONFLICT(class_id,student_id) DO UPDATE SET display_name=excluded.display_name,
          status='pending',consented_at=now(),approved_at=NULL,manager_note=NULL,reminder=NULL
        WHERE training_members.status IN ('left','declined') RETURNING class_id`,[user.id,name,code]);
      if(!result.rowCount)return error('Lớp không còn nhận yêu cầu hoặc bạn đã gửi yêu cầu.',409);
    }else{
      if(!uuid.test(text(classId)))return error('Mã lớp không hợp lệ.');
      if(action==='leave'){
        result=await pool.query(`UPDATE training_members SET status='left'
          WHERE student_id=$1 AND class_id=$2 AND status IN ('active','pending')`,[user.id,classId]);
      }else if(action==='note'||action==='remind'){
        const ids=body.ids;
        if(!Array.isArray(ids)||!ids.length||ids.length>500||ids.some(id=>typeof id!=='string'||!uuid.test(id))||
          typeof body.content!=='string'||body.content.length>500)return error('Kiểm tra danh sách và nội dung (tối đa 500 ký tự).');
        result=await pool.query(`UPDATE training_members SET ${action==='note'?'manager_note':'reminder'}=$4
          WHERE class_id=$2 AND student_id=ANY($3::uuid[]) AND status='active'
          AND EXISTS(SELECT 1 FROM training_classes WHERE id=$2 AND manager_id=$1)`,[user.id,classId,ids,text(body.content)]);
        return json({ok:true,count:result.rowCount});
      }else if(action==='toggle' || action==='rotate'){
        result=await pool.query(`UPDATE training_classes SET ${action==='toggle'?'open=NOT open':'invite_code=DEFAULT,legacy_code=NULL'}
          WHERE manager_id=$1 AND id=$2`,[user.id,classId]);
      }else{
        const actions={approve:['active','pending'],decline:['declined','pending'],remove:['left','active']};
        if(!Object.hasOwn(actions,action)||!uuid.test(text(studentId)))return error('Thao tác không hợp lệ.');
        const [next,previous]=actions[action];
        result=await pool.query(`UPDATE training_members SET status=$4,approved_at=CASE WHEN $4='active' THEN now() ELSE approved_at END
          WHERE (class_id,student_id) IN (SELECT m.class_id,m.student_id ${managerScope} AND m.student_id=$3)
          AND status=$5`,[user.id,classId,studentId,next,previous]);
      }
    }
    if(!result.rowCount)return error('Không có quyền hoặc trạng thái đã thay đổi.',409);
    return json({ok:true,id:result.rows[0]?.id});
  }catch(e){
    if(['22007','22008'].includes(e.code))return error('Ngày dự thi không hợp lệ.');
    console.error('Manager write:',e.code||e.name);
    return error('Không lưu được thay đổi. Vui lòng thử lại.',503);
  }
}

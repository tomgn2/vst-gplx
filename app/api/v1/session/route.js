import {cookies} from 'next/headers';
import {account,pool} from '../../../../lib/student-session';
import {readPhoto} from '../../../../lib/profile-photo';

export async function GET(){
  const headers={'Cache-Control':'private, no-store'};
  try{
    const user=pool&&await account(await cookies());
    if(!user)return Response.json(null,{headers});
    const {rows:[manager]}=await pool.query('SELECT display_name FROM manager_accounts WHERE account_id=$1',[user.id]);
    return Response.json({email:user.email,license:user.license,manager:manager?.display_name??null,avatar:await readPhoto(user.id)},{headers});
  }catch{
    return Response.json({error:'Không tải được tài khoản.'},{status:503,headers});
  }
}

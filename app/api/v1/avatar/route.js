import sharp from 'sharp';
import {cookies} from 'next/headers';
import {account,pool} from '../../../../lib/student-session';
import {imageData,savePhoto,removePhoto} from '../../../../lib/profile-photo';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function update(request){
  if(request.headers.get('x-vst-avatar')!=='1'||request.headers.get('sec-fetch-site')==='cross-site')
    return json({error:'Yêu cầu không hợp lệ.'},403);
  try{
    const user=pool&&await account(await cookies());
    if(!user)return json({error:'Vui lòng đăng nhập lại.'},401);
    if(request.method==='DELETE'){
      await removePhoto(user.id);
      return json({avatar:null});
    }
    const length=Number(request.headers.get('content-length'));
    if(!length||length>16384)return json({error:'Ảnh gửi lên quá lớn hoặc trống.'},413);
    const input=Buffer.from(await request.arrayBuffer());
    let photo;
    try{
      const img=sharp(input,{limitInputPixels:512*512,failOn:'error'});
      const meta=await img.metadata();
      if(!['jpeg','webp'].includes(meta.format)||meta.pages>1)throw Error();
      photo=await img.rotate().resize(256,256,{fit:'cover'}).webp({quality:85}).toBuffer();
    }catch{return json({error:'Không đọc được ảnh. Hãy chọn ảnh khác.'},400);}
    await savePhoto(user.id,photo);
    return json({avatar:imageData(photo)});
  }catch(e){
    console.error('Avatar update:',e.code||e.name);
    return json({error:'Không lưu được ảnh. Vui lòng thử lại.'},503);
  }
}
export const POST=update;
export const DELETE=update;

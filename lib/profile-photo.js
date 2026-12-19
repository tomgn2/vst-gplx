import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

const directory=process.env.AVATAR_DIR||(process.env.STUDENT_HTTPS==='1'
  ?'/var/www/hoc-lai-xe-vst/avatars':path.join(process.cwd(),'.local-avatars'));
const filename=id=>path.join(directory,`${id}.webp`);
export const imageData=buffer=>`data:image/webp;base64,${buffer.toString('base64')}`;

export async function readPhoto(id){
  try{return imageData(await readFile(filename(id)));}
  catch(error){
    if(error.code!=='ENOENT')console.error('Avatar read:',error.code);
    return null;
  }
}

export async function savePhoto(id,buffer){
  await mkdir(directory,{recursive:true,mode:0o700});
  const temp=path.join(directory,`${randomUUID()}.tmp`);
  try{
    await writeFile(temp,buffer,{mode:0o600,flag:'wx'});
    await rename(temp,filename(id));
  }finally{await rm(temp,{force:true});}
}

export const removePhoto=id=>rm(filename(id),{force:true});

import {notFound} from 'next/navigation';
import Student from '../../student';
import {grades,noindex} from '../../../lib/gplx';
export const metadata={...noindex,title:'Ôn tập lý thuyết | Học Lái Xe VST',alternates:{canonical:null}};
export default async function Practice({params}){
  const {hang}=await params;
  if(!Object.hasOwn(grades,hang))notFound();
  return <Student initialView="practice" initialLicense={grades[hang][0]}/>;
}

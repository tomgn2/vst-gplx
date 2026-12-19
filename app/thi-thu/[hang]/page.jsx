import {notFound} from 'next/navigation';
import Student from '../../student';
import {grades,noindex} from '../../../lib/gplx';
export const metadata={...noindex,title:'Thi thử GPLX | Học Lái Xe VST',alternates:{canonical:null}};
export default async function Exam({params}){
  const {hang}=await params;
  if(!Object.hasOwn(grades,hang))notFound();
  return <Student initialView="exam" initialLicense={grades[hang][0]}/>;
}

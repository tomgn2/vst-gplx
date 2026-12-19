import Student from '../../student';
import {grades} from '../../../lib/gplx';
export default async function History({searchParams}){
  const {hang}=await searchParams;
  return <Student initialView="history" initialLicense={typeof hang==='string'&&Object.hasOwn(grades,hang)?grades[hang][0]:undefined}/>;
}

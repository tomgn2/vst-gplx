import {notFound} from 'next/navigation';
import Training from '../../training';
import {noindex} from '../../../lib/gplx';

export const metadata={...noindex,title:'Tham gia lớp | Học Lái Xe VST'};
export default async function Page({params}){
  const {code=[]}=await params;
  if(code.length>1)notFound();
  return <Training mode="join" initialCode={code[0]}/>;
}

import Training from '../../training';
import {noindex} from '../../../lib/gplx';

export const metadata={...noindex,title:'Các lớp đang nhận học viên | Học Lái Xe VST'};
export default async function Page({params}){
  const {code}=await params;
  return <Training mode="join" initialCode={code}/>;
}

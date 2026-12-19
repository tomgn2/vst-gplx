import Link from 'next/link';
import Image from 'next/image';
import {notFound} from 'next/navigation';
import {GradeLinks} from '../../landing';
import {SiteFooter,SiteHeader} from '../../site-header';
import {grades} from '../../../lib/gplx';
import {lawUrl} from '../../../lib/blog';

export function generateStaticParams(){return Object.keys(grades).map(hang=>({hang}));}
export async function generateMetadata({params}){
  const {hang}=await params;
  if(!Object.hasOwn(grades,hang))return {};
  const [,title,description]=grades[hang];
  return {title:`${title} | Học Lái Xe VST`,description,alternates:{canonical:`/gplx/${hang}`}};
}
export default async function GradePage({params}){
  const {hang}=await params;
  if(!Object.hasOwn(grades,hang))notFound();
  const [label,title,description,study]=grades[hang];
  return <><SiteHeader/><main className="seo-wrap seo-detail">
    <Link href="/">Trang chủ</Link>
    <div className="seo-grade">
      <div><h1>{title}</h1><p>{description}</p><GradeLinks grade={hang}/></div>
      <div className="seo-grade-photo"><Image src={`/vst/${hang.startsWith('a')?'moto':hang==='b'?'car':'hero'}.webp`} alt="" fill unoptimized/></div>
    </div>
    <section><h2>Hạng {label} nên ôn gì?</h2><p>{study}</p></section>
    <section><h2>Cách luyện lý thuyết</h2><p>Ôn từng câu trước, xem lại đáp án sai, rồi làm đề ngẫu nhiên có giới hạn thời gian. Bạn có thể bắt đầu với tư cách khách; đăng nhập nếu muốn lưu kết quả.</p></section>
    <p>Phạm vi hạng GPLX: Điều 57 Luật số 36/2024/QH15. Tra cứu tại <a href={lawUrl}>Cổng văn bản Chính phủ</a>.</p>
    {hang==='b'&&<p><Link href="/hoc-bang-lai-xe-b2">Đang tìm tài liệu B2 cũ?</Link></p>}
  </main><SiteFooter/></>;
}

import Link from 'next/link';
import {notFound} from 'next/navigation';
import {SiteFooter,SiteHeader} from '../site-header';
import '../landing.css';
import {grades} from '../../lib/gplx';

const topics={
  'hoc-bang-lai-xe-may':{
    title:'Học bằng lái xe máy: chọn A1 hay A?',
    description:'So sánh hạng A1 và A, chọn bằng theo loại mô tô và bắt đầu học lý thuyết lái xe máy.',
    sections:[
      ['Xác định hạng theo thông số xe','Đối chiếu dung tích xi-lanh hoặc công suất điện trên giấy tờ xe. Mô tô hai bánh đến 125 cm³ hoặc đến 11 kW thuộc phạm vi hạng A1; xe vượt ngưỡng tương ứng thuộc hạng A.'],
      ['Học lý thuyết trước khi làm đề','Bắt đầu với nhóm biển báo, quy tắc chuyển hướng và nhường đường. Sau đó ôn sa hình: xác định biển ưu tiên, tín hiệu và hướng đi của từng xe.'],
    ],grades:['a1','a'],
  },
  'hoc-bang-lai-xe-o-to':{
    title:'Học bằng lái xe ô tô: chọn hạng và bắt đầu ôn',
    description:'Tìm hiểu các hạng B, C và D và cách học lý thuyết lái xe ô tô theo mục tiêu.',
    sections:[
      ['Chọn hạng theo nhu cầu sử dụng','Hạng B phù hợp để tìm hiểu khi bạn dự định lái ô tô con hoặc ô tô tải nhẹ trong phạm vi quy định. Nếu cần lái xe tải hoặc xe chở người lớn hơn, hãy đối chiếu thông số xe với phạm vi từng hạng trước khi đăng ký.'],
      ['Đọc câu hỏi theo điều kiện cụ thể','Khi ôn, chú ý cách đề phân biệt loại đường, loại xe, số chỗ và khối lượng thiết kế. Tập giải thích vì sao một lựa chọn sai trước khi chuyển sang đề thi thử.'],
    ],grades:['b','c','d'],
  },
  'hoc-bang-lai-xe-b2':{
    title:'Học bằng lái xe B2: ôn lý thuyết theo hạng nào hiện nay?',
    description:'Đang tìm học lý thuyết lái xe B2? Xem cách chọn tài liệu hạng B khi đăng ký mới và tra cứu quy định cho GPLX B2 đã cấp.',
    sections:[
      ['Nếu bạn đăng ký học mới','B2 là tên hạng trong hệ thống cũ. Nếu mục tiêu là lái ô tô con hoặc ô tô tải nhẹ, hãy đối chiếu phạm vi hạng B trong Điều 57 Luật số 36/2024/QH15 và chọn ngân hàng lý thuyết hạng B trên VST.'],
      ['Nếu bạn đã có bằng B2','Không suy ra quyền lái xe của giấy phép B2 cũ chỉ từ phạm vi hạng B hiện nay. Xem Điều 89 của luật để đối chiếu quy định chuyển tiếp và thông tin trên giấy phép đang sử dụng.'],
      ['Học lý thuyết lái xe B2 bằng tài liệu nào?','Nếu đang chuẩn bị sát hạch theo hạng hiện hành, ưu tiên câu hỏi và đề luyện của hạng đã đăng ký. Các tài liệu mang tên B2 có thể dùng thuật ngữ hoặc cấu trúc đề cũ.'],
    ],grades:['b'],
  },
};
export function generateStaticParams(){return Object.keys(topics).map(topic=>({'chu-de':topic}));}
export async function generateMetadata({params}){
  const {'chu-de':slug}=await params;
  if(!Object.hasOwn(topics,slug))return {};
  const {title,description}=topics[slug];
  return {title:`${title} | Học Lái Xe VST`,description,alternates:{canonical:`/${slug}`}};
}
export default async function TopicPage({params}){
  const {'chu-de':slug}=await params;
  if(!Object.hasOwn(topics,slug))notFound();
  const topic=topics[slug];
  return <><SiteHeader/><main className="seo-wrap seo-detail">
    <Link href="/">Trang chủ</Link><h1>{topic.title}</h1><p>{topic.description}</p>
    {topic.sections.map(([heading,text])=><section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
    <div className="seo-buttons">{topic.grades.map(grade=><Link key={grade} className="btn btn-secondary" href={`/gplx/${grade}`}>Xem hướng dẫn hạng {grades[grade][0]}</Link>)}</div>
  </main><SiteFooter/></>;
}

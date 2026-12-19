import Link from 'next/link';
import Image from 'next/image';
import {grades} from '../lib/gplx';
import {posts} from '../lib/blog';
import {SiteFooter,SiteHeader} from './site-header';
import './landing.css';

const featured=[
  ['cach-doc-bien-bao-giao-thong','/vst/moto.webp','Xe máy trên sân tập có vạch chỉ dẫn'],
  ['lo-trinh-on-thi-gplx','/vst/hero-small.webp','Sân tập lái xe với ô tô và xe máy'],
  ['bang-lai-hang-b-2025','/vst/car.webp','Học viên và người hướng dẫn trong ô tô'],
];

export function GradeLinks({grade}){
  return <div className="seo-buttons">
    <Link className="btn btn-primary" href={`/hoc/${grade}`}>Ôn tập hạng {grades[grade][0]}</Link>
    <Link className="btn btn-secondary" href={`/thi-thu/${grade}`}>Thi thử hạng {grades[grade][0]}</Link>
  </div>;
}
export default function Landing(){
  return <><SiteHeader/><main className="seo-wrap seo-main">
    <section className="seo-hero">
      <div className="seo-hero-copy"><h1>Học bằng lái xe máy và ô tô</h1>
        <p>Chọn hạng bằng lái để ôn lý thuyết và thi thử. Bạn có thể bắt đầu ngay mà không cần đăng nhập.</p>
        <div className="seo-buttons"><Link className="btn btn-primary" href="/gplx/a1">Xe máy A1</Link>
          <Link className="btn btn-secondary" href="/gplx/b">Ô tô hạng B</Link></div>
      </div>
      <picture className="seo-hero-photo"><source media="(max-width: 480px)" srcSet="/vst/hero-small.webp"/><Image src="/vst/hero.webp" alt="Ô tô và xe máy tại sân tập lái xe" fill unoptimized fetchPriority="high" loading="eager"/></picture>
    </section>
    <section className="seo-group"><h2>Học lý thuyết lái xe theo từng hạng</h2>
      <div className="seo-routes">
        <article><div className="seo-card-photo"><Image src="/vst/moto.webp" alt="Học viên tập lái xe máy theo vạch trên sân" fill unoptimized/></div><div className="seo-card-copy"><h3><Link href="/hoc-bang-lai-xe-may">Học bằng lái xe máy: A1 và A</Link></h3>
          <p>Học quy tắc đường bộ, biển báo và sa hình theo hạng mô tô.</p>
          <div className="seo-grades"><Link href="/gplx/a1">Hạng A1</Link><Link href="/gplx/a">Hạng A</Link></div></div></article>
        <article><div className="seo-card-photo"><Image src="/vst/car.webp" alt="Học viên thực hành lái ô tô cùng người hướng dẫn" fill unoptimized/></div><div className="seo-card-copy"><h3><Link href="/hoc-bang-lai-xe-o-to">Học bằng lái xe ô tô</Link></h3>
          <p>Tìm hiểu từng hạng ô tô, xe tải và xe chở người.</p>
          <div className="seo-grades"><Link href="/gplx/b">Hạng B</Link><Link href="/gplx/c">Hạng C</Link><Link href="/gplx/d">Hạng D</Link></div></div></article>
      </div>
    </section>
    <section className="seo-group seo-legacy"><h2>Đang tìm “học bằng lái xe B2”?</h2>
      <p>B2 là tên hạng theo hệ thống cũ. Tìm hiểu cách chuyển hướng sang học hạng B khi đăng ký mới và cách tra cứu nếu bạn đã có giấy phép B2.</p>
      <Link href="/hoc-bang-lai-xe-b2">Hướng dẫn học lý thuyết lái xe B2 và hạng B</Link></section>
    <section id="cam-nang" className="seo-group"><h2 id="blog-heading">Cẩm nang học lái xe</h2>
      <div className="seo-featured">{featured.map(([slug,image,alt])=>{
        const post=posts.find(item=>item.slug===slug);
        return <article key={slug}><Link href={`/blog/${slug}`}><div className="seo-card-photo"><Image src={image} alt={alt} fill unoptimized/></div>
          <div className="seo-card-copy"><small className="eyebrow">{post.category}</small><h3>{post.title}</h3></div></Link></article>;
      })}</div>
      <Link className="seo-more" href="/blog">Xem toàn bộ cẩm nang</Link>
    </section>
    <section className="seo-group seo-faq"><h2>Câu hỏi thường gặp</h2>
      <details><summary>Học bằng lái xe nên bắt đầu từ đâu?</summary><p>Chọn hạng, luyện từng nhóm câu rồi làm đề ngẫu nhiên để tìm phần còn yếu.</p></details>
      <details><summary>Học lý thuyết lái xe A1 có cần đăng nhập không?</summary><p>Không. Đăng nhập khi bạn muốn lưu tiến độ và lịch sử thi.</p></details>
      <details><summary>Đăng ký học mới nên tìm B2 hay hạng B?</summary><p>Hãy tìm hiểu hạng B theo hệ thống hiện hành; giấy phép B2 đã cấp có quy định chuyển tiếp riêng.</p></details>
    </section>
  </main><SiteFooter/></>;
}

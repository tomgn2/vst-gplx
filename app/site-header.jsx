import Link from 'next/link';
import './site.css';
import Navigation from './navigation';

// Logo và tên dùng chung cho mọi đầu trang. Ảnh logo chỉ trang trí vì tên site đã có bằng chữ bên cạnh.
export function Brand({onClick}){
  return <Link className="site-brand" href="/" onClick={onClick}>
    <img src="/brand/vst-logo.webp" width={823} height={441} alt=""/>
    <span><strong>Học Lái Xe VST</strong><small>Ôn thi giấy phép lái xe</small></span>
  </Link>;
}

export function SiteHeader(props){
  return <Navigation {...props}><Brand/></Navigation>;
}

export function SiteFooter(){
  return <footer className="site-footer"><div className="site-footer-inner">
    <div className="site-footer-brand">
      <img src="/brand/vst-logo.webp" width={823} height={441} alt="Học Lái Xe VST"/>
      <p>Ôn thi lý thuyết giấy phép lái xe hạng A1, A, B, C, D.</p>
    </div>
    <nav aria-label="Liên kết cuối trang">
      <Link href="/gplx/a1">Hạng A1</Link><Link href="/gplx/a">Hạng A</Link><Link href="/gplx/b">Hạng B</Link>
      <Link href="/gplx/c">Hạng C</Link><Link href="/gplx/d">Hạng D</Link><Link href="/blog">Cẩm nang</Link>
    </nav>
  </div></footer>;
}

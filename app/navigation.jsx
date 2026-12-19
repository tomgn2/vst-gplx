'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useSession} from './session';
import {Home,BookOpen,ClipboardCheck,ChartColumn,Menu,ChevronDown,LogOut} from 'lucide-react';

function Grades(){
  return <div className="nav-grades">
    <section><Link href="/hoc-bang-lai-xe-may">Xe máy</Link>
      <Link href="/gplx/a1">A1 · Đến 125 cm³</Link><Link href="/gplx/a">A · Trên 125 cm³</Link></section>
    <section><Link href="/hoc-bang-lai-xe-o-to">Ô tô</Link>
      <Link href="/gplx/b">B · Ô tô con</Link><Link href="/gplx/c">C · Xe tải</Link>
      <Link href="/gplx/d">D · Xe chở người</Link></section>
    <Link href="/hoc-bang-lai-xe-b2">Tra cứu bằng B2 cũ</Link>
  </div>;
}

export default function Navigation({children,license,onLogin}){
  const path=usePathname();
  const {user}=useSession();
  const [menu,setMenu]=useState(''),[last,setLast]=useState('');
  const [error,setError]=useState('');
  const root=useRef(null),trigger=useRef(null);
  const routeGrade=path.match(/^\/(?:gplx|hoc|thi-thu)\/(a1|a|b|c|d)$/)?.[1];
  useEffect(()=>{
    setMenu('');
    try{
      const value=license?.toLowerCase()||routeGrade;
      if(value)sessionStorage.setItem('vst-grade',value);
      const stored=sessionStorage.getItem('vst-grade');
      if(/^(a1|a|b|c|d)$/.test(stored))setLast(stored);
    }catch{}
  },[path,license,routeGrade]);
  useEffect(()=>{
    if(!menu)return;
    const close=e=>{if(!root.current?.contains(e.target))setMenu('');};
    const escape=e=>{if(e.key==='Escape'){setMenu('');trigger.current?.focus();}};
    document.addEventListener('pointerdown',close);
    document.addEventListener('focusin',close);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',close);
      document.removeEventListener('focusin',close);
      document.removeEventListener('keydown',escape);
    };
  },[menu]);
  const grade=license?.toLowerCase()||routeGrade||last||user?.license?.toLowerCase()||'a1';
  const current=active=>active?'page':undefined;
  const controls=id=>({'aria-controls':`nav-${id}`,'aria-expanded':menu===id,onClick:e=>{
    trigger.current=e.currentTarget;setMenu(menu===id?'':id);
  }});
  async function logout(){
    try{
      const r=await fetch('/api/v1/student',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});
      if(!r.ok&&r.status!==401)throw Error();
      window.location.assign('/');
    }catch{setError('Không đăng xuất được. Hãy thử lại.');}
  }
  const quick=[['/','Trang chủ',Home],[`/hoc/${grade}`,'Ôn tập',BookOpen],[`/thi-thu/${grade}`,'Thi thử',ClipboardCheck],['/tien-do','Tiến độ',ChartColumn]];
  const link=([href,label,Icon],mobile=false)=><Link key={href} href={href} aria-current={current(path===href)}>
    {mobile&&<Icon size={20} aria-hidden="true"/>}{label}</Link>;
  const classes=user&&<Link href="/lop-hoc" aria-current={current(path==='/lop-hoc'||path.startsWith('/tham-gia'))}>Lớp học</Link>;
  const manage=user?.manager&&<Link href="/quan-ly" aria-current={current(path==='/quan-ly')}>Quản lý</Link>;
  const guides=<Link href="/blog" aria-current={current(path.startsWith('/blog'))}>Cẩm nang</Link>;
  const history=<Link href={`/lich-su?hang=${grade}`} aria-current={current(path==='/lich-su')}>Lịch sử thi</Link>;
  return <header ref={root} className="site-header" onClick={event=>{if(event.target.closest('a'))setMenu('');}}>
    <div className="site-bar">{children}
      <nav className="site-links" aria-label="Điều hướng chính">
        {link(quick[0])}
        <div className="nav-holder">
          <button {...controls('grades')} aria-current={current(path.startsWith('/gplx/')||path.startsWith('/hoc-bang-'))}>Hạng GPLX <ChevronDown size={15}/></button>
          <div id="nav-grades" hidden={menu!=='grades'} className="nav-popup"><Grades/></div>
        </div>
        {link(quick[1])}{link(quick[2])}{guides}{user===null&&link(quick[3])}{classes}{manage}
      </nav>
      <div className="nav-holder nav-user">
        {user===undefined?<span className="nav-pending" aria-label="Đang tải tài khoản" role="status"/>:user?<><button {...controls('account')} aria-label="Tài khoản"><span>{user.avatar?<img alt="" width="36" height="36" src={user.avatar}/>:(user.manager||user.email)[0].toUpperCase()}</span><ChevronDown size={16}/></button>
          <nav id="nav-account" className="nav-popup" hidden={menu!=='account'} aria-label="Tài khoản cá nhân">
            <strong>{user.manager||user.email}</strong><small>Hạng đang học: {grade.toUpperCase()}</small>
            <Link href="/tai-khoan">Hồ sơ cá nhân</Link>{link(quick[3])}{history}{classes}
            <Link href="/tham-gia">Tham gia lớp</Link>
            <button onClick={logout}><LogOut size={16}/>Đăng xuất</button>
            {error&&<p role="alert">{error}</p>}
          </nav></>:onLogin?<button className="btn btn-primary" onClick={onLogin}>Đăng nhập</button>
          :<Link className="btn btn-primary" href="/tai-khoan">Đăng nhập</Link>}
      </div>
    </div>
    <nav className="nav-mobile" aria-label="Thao tác nhanh">
      {quick.map(item=>link(item,true))}
      <button {...controls('more')}><Menu size={20}/>Thêm</button>
      <div id="nav-more" hidden={menu!=='more'} className="nav-popup">
        {manage}{classes}{guides}{history}<Link href="/tham-gia">Tham gia lớp</Link>
        <details><summary>Hạng GPLX</summary><Grades/></details>
      </div>
    </nav>
  </header>;
}

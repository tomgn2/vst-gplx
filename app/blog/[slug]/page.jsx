import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Cover} from '../../blog-cards';
import {SiteFooter,SiteHeader} from '../../site-header';
import {lawUrl,posts} from '../../../lib/blog';

export function generateStaticParams(){return posts.map(({slug})=>({slug}));}
export async function generateMetadata({params}) {
  const {slug}=await params;
  const post=posts.find(p=>p.slug===slug);
  if(!post)return {};
  const url=`/blog/${slug}`;
  return {title:`${post.title} | Học Lái Xe VST`,description:post.description,
    alternates:{canonical:url},openGraph:{type:'article',title:post.title,description:post.description,url,locale:'vi_VN'}};
}
export default async function BlogPost({params}){
  const {slug}=await params;
  const post=posts.find(p=>p.slug===slug);
  if(!post)notFound();
  return <><SiteHeader/><main className="blog-article">
    <nav className="blog-crumbs" aria-label="Đường dẫn"><Link href="/">Trang chủ</Link><span aria-hidden="true">/</span><Link href="/blog">Cẩm nang</Link></nav>
    <article>
      <small className="eyebrow">{post.category}</small><h1>{post.title}</h1><p>{post.description}</p>
      <Cover category={post.category}/>
      {post.sections.map(([heading,text])=><section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
      {post.category==='Luật giao thông'&&<p className="blog-source">Nguồn: Luật Trật tự, an toàn giao thông đường bộ số 36/2024/QH15. Tra cứu theo số văn bản trên <a href={lawUrl}>Cổng văn bản Chính phủ</a>.</p>}
      <Link className="btn btn-primary" href="/">Vào ôn thi GPLX</Link>
    </article>
    <aside className="blog-related"><h2>Bài viết liên quan</h2>{posts.filter(p=>p.slug!==slug&&p.category===post.category).slice(0,3).map(p=>
      <Link key={p.slug} href={`/blog/${p.slug}`}>{p.title}</Link>)}</aside>
  </main><SiteFooter/></>;
}

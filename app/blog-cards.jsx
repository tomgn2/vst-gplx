import Link from 'next/link';
import {BookOpen, Scale, ShieldCheck} from 'lucide-react';
import {posts} from '../lib/blog';
import './blog.css';

export function Cover({category}) {
  const [Icon,tone]=category==='Luật giao thông'?[Scale,'law']:category==='An toàn'?[ShieldCheck,'safe']:[BookOpen,'study'];
  return <div className={`blog-cover ${tone}`} aria-hidden="true"><Icon size={42}/><span/><span/></div>;
}
export default function BlogCards(){
  return <section className="blog-block">
    <h1>Cẩm nang học lái xe</h1>
    <p>Hướng dẫn ôn thi GPLX, kỹ năng an toàn và quy định giao thông Việt Nam.</p>
    <div className="blog-grid">{posts.map(post=><article key={post.slug}>
      <Link href={`/blog/${post.slug}`}><Cover category={post.category}/><div className="blog-card-copy">
        <small className="eyebrow">{post.category}</small><h2>{post.title}</h2><p>{post.description}</p>
      </div></Link>
    </article>)}</div>
  </section>;
}

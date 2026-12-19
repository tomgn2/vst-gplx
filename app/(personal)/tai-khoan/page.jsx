import Student from '../../student';
export default async function Profile({searchParams}){
  const {next}=await searchParams;
  const destination=typeof next==='string'&&/^\/(?:quan-ly|lop-hoc|tham-gia|(?:tham-gia|m)\/(?:[a-hj-np-z2-9]{4}|[a-f0-9]{32}))$/i.test(next)?next:undefined;
  return <Student initialView="profile" afterLogin={destination}/>;
}

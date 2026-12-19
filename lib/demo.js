export const licenses = ['A1','A','B1','B','C1','C','D1','D2','D','BE','C1E','CE','D1E','D2E','DE'];
export const bankVersion = 'demo-v1';
export const questions = [
  {id:1, text:'Khi đèn tín hiệu chuyển sang màu đỏ, người điều khiển xe phải làm gì?', options:['Tăng tốc qua giao lộ','Dừng trước vạch dừng, trừ trường hợp được phép đi','Đi tiếp nếu đường vắng'], correct:1, note:'Đèn đỏ báo hiệu cấm đi, trừ trường hợp có chỉ dẫn cho phép.'},
  {id:2, text:'Trước khi chuyển làn đường, bạn nên làm gì?', options:['Bật tín hiệu, quan sát và chỉ chuyển làn khi an toàn','Chuyển làn ngay rồi bật tín hiệu','Chỉ quan sát xe phía trước'], correct:0, note:'Quan sát gương, kiểm tra điểm mù và báo hiệu trước khi chuyển làn.'},
  {id:3, text:'Khi trời mưa, mặt đường trơn, cách lái xe nào an toàn hơn?', options:['Bám sát xe phía trước','Phanh gấp ở đoạn đường cong','Giảm tốc độ và tăng khoảng cách với xe phía trước'], correct:2, note:'Đường trơn làm tăng quãng đường phanh.'},
  {id:4, text:'Bạn nên xử lý thế nào khi cần sử dụng điện thoại lúc đang lái xe?', options:['Dừng xe tại nơi được phép và an toàn rồi sử dụng','Vừa lái xe vừa nhắn tin','Giảm tốc độ và đọc tin nhắn'], correct:0, note:'Dừng xe an toàn giúp tránh mất tập trung khi điều khiển phương tiện.'},
  {id:5, text:'Khi thấy người đi bộ đang qua đường ở vạch dành cho người đi bộ, bạn nên làm gì?', options:['Bấm còi để họ đi nhanh hơn','Giảm tốc độ, dừng nếu cần và nhường đường','Lách qua trước mặt họ'], correct:1, note:'Chủ động nhường đường và giữ khoảng cách an toàn.'},
];
export function grade(answers) {
  return {score:questions.filter((q,i)=>answers[i] === q.correct).length,total:questions.length};
}

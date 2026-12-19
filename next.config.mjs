const imageOrigin = process.env.QUESTION_IMAGE_ORIGIN;

export default {
  async rewrites() {
    return imageOrigin ? [{
      source: '/question-images/:file',
      destination: `${new URL('/question-images/', imageOrigin).href}:file`,
    }] : [];
  },
};

import { expect, test } from '@playwright/test';

test('renders emotion styles in the head instead of the body', async ({
  request,
}) => {
  const response = await request.get('/');
  const html = await response.text();
  const [head = '', body = ''] = html.split('</head>');

  expect(head).toContain('data-emotion');
  expect(body).not.toContain('data-emotion');
});

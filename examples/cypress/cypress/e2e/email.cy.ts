describe('Mailinator email', () => {
  it('retrieves an email and checks its subject and body', () => {
    const email = {
      subject: 'Your order confirmation',
      body: 'Thanks for your order. Your order number is 12345.',
    };

    cy.task<{ subject: string; body: string }>('mailinatorEmail', email).then((message) => {
      expect(message.subject).to.equal(email.subject);
      expect(message.body).to.contain(email.body);
    });
  });
});

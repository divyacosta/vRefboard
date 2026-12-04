const page = chrome.runtime.getURL('board.html');

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type !== 'open-board') return;
  const order = { ...msg.order, from: sender.tab.id };   // o quadro avisa essa aba do progresso
  chrome.storage.local.set({ ['pending:' + order.id]: order }).then(() =>
    chrome.tabs.create({ url: page + '#' + encodeURIComponent(order.id), index: sender.tab.index + 1, active: false })).then(() => reply({}), e => reply({ error: String(e) }));
  return true;
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: page }));

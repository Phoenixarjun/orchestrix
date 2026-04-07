import '@testing-library/jest-dom';

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

window.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

jest.mock('sockjs-client', () => {
  return class MockSockJS {
    onopen: ((() => void) | null) = null;
    onclose: ((() => void) | null) = null;
    onmessage: ((() => void) | null) = null;
    onerror: ((() => void) | null) = null;
    send = jest.fn();
    close = jest.fn();
    readyState = 1;
    constructor() {
      setTimeout(() => {
        if (this.onopen) {
          this.onopen();
        }
      }, 0);
    }
  };
});

jest.mock('@stomp/stompjs', () => ({
  Client: jest.fn().mockImplementation(() => ({
    activate: jest.fn(),
    deactivate: jest.fn(),
    subscribe: jest.fn(() => ({ unsubscribe: jest.fn() })),
    publish: jest.fn(),
    connected: true,
  })),
  type: {
    STOMP: 'STOMP',
  },
}));
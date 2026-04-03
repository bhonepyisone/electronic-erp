import { useGlobalModal } from '../components/GlobalModalProvider';

export const useCustomAlerts = () => {
  const { alert, confirm, prompt } = useGlobalModal();

  // Keep the browser globals untouched.
  // The modal helpers are Promise-based async APIs, while window.alert/
  // window.confirm/window.prompt are synchronous. Overriding the globals
  // makes existing code treat Promises as immediate truthy values.
  return { alert, confirm, prompt };
};

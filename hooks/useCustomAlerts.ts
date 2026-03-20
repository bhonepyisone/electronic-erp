import { useEffect } from 'react';
import { useGlobalModal } from '../components/GlobalModalProvider';

export const useCustomAlerts = () => {
  const { alert, confirm, prompt } = useGlobalModal();

  useEffect(() => {
    const originalAlert = window.alert;
    const originalConfirm = window.confirm;
    const originalPrompt = window.prompt;

    window.alert = alert;
    window.confirm = confirm;
    window.prompt = prompt;

    return () => {
      window.alert = originalAlert;
      window.confirm = originalConfirm;
      window.prompt = originalPrompt;
    };
  }, [alert, confirm, prompt]);

  return { alert, confirm, prompt };
};

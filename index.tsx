
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ConfigProvider theme={{
      algorithm: theme.darkAlgorithm, // Use dark theme algorithm
      token: {
        colorPrimary: '#818cf8', // Use the primary color from theme config
        colorInfo: '#818cf8',
        colorSuccess: '#34d399',
        colorWarning: '#fbbf24',
        colorError: '#f87171',
        colorBgBase: '#0f172a',
        colorTextBase: '#f1f5f9',
        borderRadius: 8,
      },
      components: {
        Button: {
          colorPrimary: '#818cf8',
          colorPrimaryHover: '#6366f1',
          colorPrimaryActive: '#4f46e5',
          algorithm: true,
        },
        Card: {
          colorBgContainer: '#1e293b',
          colorBorderSecondary: '#334155',
        },
        Layout: {
          colorBgHeader: '#1e293b',
          colorBgBody: '#0f172a',
        },
        Table: {
          colorBgContainer: '#1e293b',
          colorText: '#f1f5f9',
          colorBorderSecondary: '#334155',
        },
        Input: {
          colorBgContainer: '#1e293b',
          colorText: '#f1f5f9',
          colorBorder: '#334155',
          colorPrimary: '#818cf8',
          colorPrimaryHover: '#6366f1',
          activeBorderColor: '#818cf8',
          hoverBorderColor: '#818cf8',
        },
        Select: {
          colorBgContainer: '#1e293b',
          colorText: '#f1f5f9',
          colorBorder: '#334155',
          colorPrimary: '#818cf8',
          optionSelectedBg: 'rgba(129, 140, 248, 0.2)',
          colorTextPlaceholder: '#94a3b8',
        },
        DatePicker: {
          colorBgContainer: '#1e293b',
          colorText: '#f1f5f9',
          colorBorder: '#334155',
          colorPrimary: '#818cf8',
        },
        InputNumber: {
          colorBgContainer: '#1e293b',
          colorText: '#f1f5f9',
          colorBorder: '#334155',
          colorPrimary: '#818cf8',
          activeBorderColor: '#818cf8',
          hoverBorderColor: '#818cf8',
        },
      },
    }}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </React.StrictMode>
);

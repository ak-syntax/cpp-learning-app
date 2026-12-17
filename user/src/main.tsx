import { StrictMode } from 'react'
import { Capacitor } from '@capacitor/core'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('capacitor-native')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

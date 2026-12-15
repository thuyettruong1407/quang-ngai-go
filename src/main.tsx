import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/tokens.css'
import './index.css'
import './App.css'
import './styles/cloud.css'
import './styles/coast.css'
import './styles/postcard.css'
import { LanguageProvider } from './components/layout/language'
import { startPwa } from './lib/pwa'

startPwa()
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter basename={import.meta.env.BASE_URL}><LanguageProvider><App /></LanguageProvider></BrowserRouter></StrictMode>)
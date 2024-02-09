import { BrowserRouter, Routes, Route } from 'react-router-dom'
import home from './pages/home';
import about from './pages/signup';
import contact from './pages/signin';
import services from './pages/profile';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<home/>} />
        <Route path="/" element={<signin/>} />
        <Route path="/" element={<signup/>} />
        <Route path="/" element={<profile/>} />
      </Routes>
    </BrowserRouter>
  );
    
}

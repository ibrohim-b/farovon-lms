
import { AuthProvider } from './contexts/AuthContext';
import { MotivationProvider } from './contexts/MotivationContext';
import AppRoutes from './routes';
import { ToastContainer } from 'react-toastify';
import TourGuide from './components/common/TourGuide';
import 'react-toastify/dist/ReactToastify.css';

function App() {
  return (
    <AuthProvider>
      <MotivationProvider>
        <AppRoutes />
        <TourGuide />
        <ToastContainer position="top-right" autoClose={3000} />
      </MotivationProvider>
    </AuthProvider>
  );
}

export default App;

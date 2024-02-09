import { Link } from 'react-router-dom';
import { useState } from 'react';

export default function Header() {
  const [showMenu, setShowMenu] = useState(false);

  const toggleMenu = () => {
    setShowMenu(!showMenu);
  };

  return (
    <div className='bg-gray-800'>
      <div className='flex justify-between items-center max-w-6xl mx-auto p-3'>
        <Link to='/' className='text-white text-xl font-bold'>
          Login Authentication Application
        </Link>
        <div className='lg:hidden'>
          <button onClick={toggleMenu} className='text-white focus:outline-none'>
            {showMenu ? (
              <svg
                xmlns='http://www.w3.org/2000/svg'
                className='h-6 w-6'
                fill='none'
                viewBox='0 0 24 24'
                stroke='currentColor'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M6 18L18 6M6 6l12 12'
                />
              </svg>
            ) : (
              <svg
                xmlns='http://www.w3.org/2000/svg'
                className='h-6 w-6'
                fill='none'
                viewBox='0 0 24 24'
                stroke='currentColor'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M4 6h16M4 12h16m-7 6h7'
                />
              </svg>
            )}
          </button>
        </div>
        <ul className={`lg:flex ${showMenu ? 'flex flex-col bg-gray-800' : 'hidden'}`}>
          <Link to='/' className='text-white hover:text-gray-300 py-2 px-4 block'>
            <li>Home</li>
          </Link>
          <Link to='/signin' className='text-white hover:text-gray-300 py-2 px-4 block'>
            <li>Sign In</li>
          </Link>
        </ul>
      </div>
    </div>
  );
}

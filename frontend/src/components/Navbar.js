import React from "react";
import { Link } from "react-router-dom";

const Navbar = () => {
  return (
    <nav className="bg-gray-800 text-white p-4 flex justify-around shadow-md">
      <Link to="/" className="hover:text-blue-400 transition">Accueil</Link>
      <Link to="/CreateShout" className="hover:text-green-400 transition">Créer un Shout</Link>
      <Link to="/MeConfier" className="hover:text-pink-400 transition">Me confier</Link>
      <Link to="/profile" className="hover:text-indigo-400 transition">Profil</Link>
      <Link to="/Upload" className="hover:text-yellow-400 transition">Upload</Link>
    </nav>
  );
};

export default Navbar;

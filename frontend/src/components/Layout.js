import React from "react";
import Navbar from "./Navbar";
import BottomNav from "./BottomNav";

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 mt-16 mb-20">{children}</main>
      <BottomNav />
    </div>
  );
};

export default Layout;

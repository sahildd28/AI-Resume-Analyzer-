import React from "react";

export default function InputForm() {
  return (
    <form className="flex flex-col space-y-4">
      <input
        type="text"
        placeholder="Type something..."
        className="border-2 border-gray-300 p-2 rounded-md"
      />
      <button className="bg-blue-500 text-white p-2 rounded-md">
        Submit
      </button>
    </form>
  );
}

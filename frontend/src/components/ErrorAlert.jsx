import React from 'react';

export default function ErrorAlert({ message, title = 'Something went wrong' }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}

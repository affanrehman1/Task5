import React, { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { QrReader } from 'react-qr-reader';
import { io } from 'socket.io-client';
import './App.css';

const socket = io('http://192.168.16.1');

function MyIdentity({ userId }) {
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');

  useEffect(() => {
    const storedName = localStorage.getItem('userName');
    if (storedName) {
      setName(storedName);
      setSavedName(storedName);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    localStorage.setItem('userName', trimmed);
    setSavedName(trimmed);
  };

  const qrValue =
    savedName && userId
      ? JSON.stringify({ id: userId, name: savedName })
      : '';

  return (
    <div className="card">
      <h2>My Identity</h2>
      <form onSubmit={handleSubmit} className="identity-form">
        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit">Save</button>
      </form>
      {savedName && (
        <div className="qr-section">
          <p>Your QR code (others can scan this to connect):</p>
          <QRCodeCanvas value={qrValue} size={180} />
          <p className="small-text">Name: {savedName}</p>
        </div>
      )}
    </div>
  );
}

function Scanner({ onFriendConnected, userId }) {
  const [isScanning, setIsScanning] = useState(false);

  const handleScan = (result, error) => {
    if (!!error) {
      return;
    }
    if (!result?.text) return;

    try {
      const friendData = JSON.parse(result.text);
      if (!friendData?.name) {
        alert('Scanned code is missing a name.');
        return;
      }

      const friend = {
        id: friendData.id,
        name: friendData.name,
      };

      const stored = localStorage.getItem('friendsList');
      let list = [];
      if (stored) {
        try {
          list = JSON.parse(stored);
          if (!Array.isArray(list)) list = [];
        } catch {
          list = [];
        }
      }

      const alreadyExists = list.some((f) => {
        if (!f) return false;
        if (friend.id && f.id) {
          return f.id === friend.id;
        }
        return f.name === friend.name;
      });
      if (!alreadyExists) {
        list.push(friend);
        localStorage.setItem('friendsList', JSON.stringify(list));
      }

      if (onFriendConnected) {
        onFriendConnected(list);
      }
      alert('Connected with ' + friendData.name);

      if (userId && friend.id) {
        const myName = localStorage.getItem('userName') || 'Me';
        socket.emit('friend-connected', {
          fromId: userId,
          fromName: myName,
          toId: friend.id,
          toName: friend.name,
        });
      }
    } catch (e) {
      console.error('Error parsing QR data', e);
      alert('Could not read this QR code.');
    }
  };

  return (
    <div className="card">
      <h2>Scan Friend</h2>
      <button onClick={() => setIsScanning((prev) => !prev)}>
        {isScanning ? 'Close Camera' : 'Open Camera'}
      </button>
      {isScanning && (
        <div className="scanner-wrapper">
          <QrReader
            onResult={handleScan}
            constraints={{ facingMode: 'environment' }}
            style={{ width: '100%' }}
          />
          <p className="small-text">
            Point your camera at your friend's QR code.
          </p>
        </div>
      )}
    </div>
  );
}

function FriendsList({ friends }) {
  return (
    <div className="card">
      <h2>Friends List</h2>
      {friends.length === 0 ? (
        <p className="small-text">No friends connected yet.</p>
      ) : (
        <ul className="friends-list">
          {friends.map((friend, index) => (
            <li key={index}>{friend.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function App() {
  const [friends, setFriends] = useState([]);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    let id = localStorage.getItem('userId');
    if (!id) {
      if (window.crypto && window.crypto.randomUUID) {
        id = window.crypto.randomUUID();
      } else {
        id = `user-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      }
      localStorage.setItem('userId', id);
    }
    setUserId(id);
    socket.emit('register', { userId: id });
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem('friendsList');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setFriends(parsed);
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    const handleSocketFriendConnected = (payload) => {
      if (!userId) return;
      const { fromId, fromName, toId, toName } = payload || {};
      if (!fromId || !toId) return;

      if (fromId !== userId && toId !== userId) return;

      const other =
        fromId === userId
          ? { id: toId, name: toName }
          : { id: fromId, name: fromName };

      setFriends((prev) => {
        const exists = prev.some((f) => f && f.id === other.id);
        if (exists) return prev;
        const updated = [...prev, other];
        localStorage.setItem('friendsList', JSON.stringify(updated));
        return updated;
      });
    };

    socket.on('friend-connected', handleSocketFriendConnected);
    return () => {
      socket.off('friend-connected', handleSocketFriendConnected);
    };
  }, [userId]);

  const handleFriendConnected = (updatedList) => {
    setFriends(updatedList);
  };

  return (
    <div className="App">
      <h1>Friend Connect (QR)</h1>
      <div className="layout">
        <div className="top">
          <MyIdentity userId={userId} />
        </div>
        <div className="middle">
          <Scanner
            onFriendConnected={handleFriendConnected}
            userId={userId}
          />
        </div>
        <div className="bottom">
          <FriendsList friends={friends} />
        </div>
      </div>
    </div>
  );
}

export default App;

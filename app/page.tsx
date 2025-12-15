'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Client, IMessage } from '@stomp/stompjs';

const BASE_URL = 'ws://localhost:8089/crm'; // ws:// or wss:// to your gateway
const WS_ENDPOINT = '/crm-notification-socket';

// These must match your backend data
const SCHEMA_NAME = 'demo';
const TABLE_NAME = 'comments__c';
const COLUMN_NAME = 'session_name__c';
const COLUMN_VALUE = '0NQ4AQTV00EXJ';

// Hardcoded JWT used for testing; paste a real one from your system
const HARDCODED_JWT =
  'eyJhbGciOiJSUzI1NiIsInR5cCIgOiAiSldUIiwia2lkIiA6ICJtQUJfRzNRVURZUEVQRk5OS2s3eFhjWlNubEFiRDlpam5PUjNXeXlCNzk4In0.eyJleHAiOjE3NjU4MTM5OTUsImlhdCI6MTc2NTc3Nzk5NiwianRpIjoiNzExNGQ0MzQtZTIwZS00NzIxLWJjZWYtMmEyYTRkNjY3ZTc2IiwiaXNzIjoiaHR0cDovL2xvY2FsaG9zdDo4MDgxL3JlYWxtcy9kZW1vIiwic3ViIjoiYTkyNDM4NGUtZGE1Yi00NTlkLTllZmItNDQzNzFmY2VlYWI4IiwidHlwIjoiQmVhcmVyIiwiYXpwIjoiZGVtbyIsInNlc3Npb25fc3RhdGUiOiI5MDNiMTkyMy02OTQ4LTRlN2QtODc0Yy0yYWU4YWYxOWFjMmEiLCJhY3IiOiIxIiwiYWxsb3dlZC1vcmlnaW5zIjpbImh0dHA6Ly9kZW1vLnVuaXR5c3BoZXJlLnNpdGUvKiIsImh0dHA6Ly8xNTcuMjAuMjE1LjE2MC8qIiwiaHR0cDovLzE1Ny4yMC4yMTUuMTYwLyIsImh0dHA6Ly9kZW1vLnVuaXR5c3BoZXJlLnNpdGU6MzAwNC8qIiwiaHR0cDovLzIxMC43OS4xMjguMjUxLyoiLCJodHRwOi8vZGVtby51bml0eXNwaGVyZS5pbmZvIiwiaHR0cDovL2RlbW8udW5pdHlzcGhlcmUuaW5mby8qIiwiaHR0cDovL2xvY2FsaG9zdDozMDAxLyIsImh0dHA6Ly9sb2NhbGhvc3Q6MzAwMS8qIiwiaHR0cDovL2RlbW8udW5pdHlzcGhlcmUuc2l0ZSIsImh0dHA6Ly8yMTAuNzkuMTI4LjI1MS8iLCJodHRwOi8vZGVtby51bml0eXNwaGVyZS5zaXRlOjMwMDQvIl0sInJlYWxtX2FjY2VzcyI6eyJyb2xlcyI6WyJUZWFtX01lbWJlciIsIk1hcmtldGluZ19JbmNoYXJnZSIsIlN1cGVyIEFkbWluIiwiTWFya2V0aW5nX01lbWJlciIsIlRlYW1fSW5jaGFyZ2UiLCJNYW5hZ2VyIl19LCJzY29wZSI6InByb2ZpbGUgZW1haWwiLCJzaWQiOiI5MDNiMTkyMy02OTQ4LTRlN2QtODc0Yy0yYWU4YWYxOWFjMmEiLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwibmFtZSI6InN1cHBvcnQgc3VwcG9ydCIsInByZWZlcnJlZF91c2VybmFtZSI6InN1cHBvcnRAdW5pdHlzcGhlcmUuY29tIiwiZ2l2ZW5fbmFtZSI6InN1cHBvcnQiLCJmYW1pbHlfbmFtZSI6InN1cHBvcnQiLCJlbWFpbCI6InN1cHBvcnRAdW5pdHlzcGhlcmUuY29tIn0.ZFW7DEDhsSCXiwzhRda5QCFu-Y6xNan1uxhA62j92kvbvZmRaGow8p97og-Ts9GdJQ5gnT9G6kYJpI5b84YnUsz6Z952z0xy-YbXBLbz5TN6zbGEB91DxHFe_vKiI19SAroN63pJOD9mXzr9vIO4rDhkkoCM9pKddgi-xj-jm--Arvt12ubCPYkJh13mZ8z4QZF5FE-aFYYMMkLPLVpgAB03Rcbij2OzsTWz93Sx48u9rCQC84TqAUV9mLlJM8JBF_evM4CH-25mw2tiNKmWJ-hjGxsi06ZMotDf_6-838-L8iBzdg8rwJz_X-f9Eu-Px4rBRWg40nlWzMXsc1PISg';

// Cookie name must match AuthorizationFilter: 'token'
function setAuthCookie() {
  document.cookie = `token=${HARDCODED_JWT}; path=/;`;
}

const App: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const clientRef = useRef<Client | null>(null);

  const destination = `/notification-topic/session/${SCHEMA_NAME}/${TABLE_NAME}/${COLUMN_NAME}/${COLUMN_VALUE}`;

  function addLog(msg: string) {
    setLogs((prev) => [...prev, `[${new Date().toISOString()}] ${msg}`]);
  }

  const connect = () => {
    if (clientRef.current && clientRef.current.active) {
      addLog('Already connected or connecting.');
      return;
    }

    // 1) Set cookie so AuthenticationFilter/AuthorizationFilter can see the token
    setAuthCookie();
    addLog('Auth cookie set.');

    // 2) Create STOMP client over native WebSocket (ws protocol)
    const brokerURL = `${BASE_URL}${WS_ENDPOINT}`; // e.g. ws://localhost:8080/crm-notification-socket

    const client = new Client({
      brokerURL,
      reconnectDelay: 5000,
      debug: (str) => {
        // comment this out if too noisy
        console.log(str);
      },
      onConnect: (frame) => {
        addLog(`Connected: ${frame.command}`);
        setConnected(true);

        client.subscribe(destination, (message: IMessage) => {
          addLog(`Message received on ${destination}`);
          try {
            const body = JSON.parse(message.body);
            console.log('Arup test start', body);
            addLog(JSON.stringify(body, null, 2));
            console.log('Arup test end');
          } catch {
            addLog(`Raw message: ${message.body}`);
          }
        });

        addLog(`Subscribed to ${destination}`);
      },
      onStompError: (frame) => {
        addLog(`STOMP error: ${frame.headers['message'] || ''}`);
        addLog(frame.body);
      },
      onWebSocketError: (event) => {
        addLog(`WebSocket error: ${event.toString()}`);
      },
      onDisconnect: () => {
        addLog('Disconnected.');
        setConnected(false);
      },
    });

    client.activate();
    clientRef.current = client;
    addLog(`Connecting to ${brokerURL} ...`);
  };

  const disconnect = () => {
    if (clientRef.current) {
      addLog('Disconnecting ...');
      clientRef.current.deactivate();
      clientRef.current = null;
    }
  };

  useEffect(() => {
    // optional: auto-connect on mount
    // connect();
    return () => {
      if (clientRef.current) {
        clientRef.current.deactivate();
      }
    };
  }, []);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '1.5rem' }}>
      <h2>CRM WebSocket Test (React + ws)</h2>

      <div style={{ marginBottom: '0.5rem' }}>
        <div><strong>Base URL:</strong> {BASE_URL}{WS_ENDPOINT}</div>
        <div><strong>Destination:</strong> {destination}</div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <button onClick={connect} disabled={connected}>
          Connect & Subscribe
        </button>
        <button onClick={disconnect} disabled={!connected} style={{ marginLeft: '0.5rem' }}>
          Disconnect
        </button>
      </div>

      <div>
        <strong>Logs</strong>
        <pre
          style={{
            marginTop: '0.5rem',
            padding: '0.5rem',
            border: '1px solid #ccc',
            height: '320px',
            overflowY: 'auto',
            background: '#fafafa',
            whiteSpace: 'pre-wrap',
          }}
        >
          {logs.join('\n')}
        </pre>
      </div>
    </div>
  );
};

export default App;
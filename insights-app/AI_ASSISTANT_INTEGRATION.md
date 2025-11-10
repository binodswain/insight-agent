# AI Assistant Integration

This document describes the integration between the AI Assistant chat interface and the backend API service.

## Overview

The AI Assistant sidebar in the Insights App is now fully integrated with the backend API service. Users can send messages through the chat interface, and the messages are processed by the SQL agent running on the backend.

## Features

- **Real-time chat interface**: Send messages and receive AI responses
- **Loading states**: Visual feedback while the AI is processing
- **Error handling**: Graceful error messages if the API is unavailable
- **Message history**: Chat history is maintained during the session
- **Auto-scroll**: Automatically scrolls to the latest message
- **Resizable sidebar**: Drag to resize the chat panel
- **Responsive design**: User and AI messages have distinct styling

## Architecture

### Frontend (React)
- **Component**: `App.jsx` contains the main chat logic
- **API Communication**: Uses `fetch` API to send POST requests to `/chat` endpoint
- **State Management**: React hooks manage messages, loading state, and UI state

### Backend (FastAPI)
- **Endpoint**: `POST /chat`
- **Agent**: Google ADK SQL Agent processes queries
- **Session Management**: In-memory session service maintains conversation context

## API Integration

### Request Format
```json
{
  "message": "What are the top 5 products by sales?",
  "user_id": "default_user",
  "session_id": "default_session"
}
```

### Response Format
```json
{
  "response": "Here are the top 5 products by sales...",
  "user_id": "default_user",
  "session_id": "default_session"
}
```

## Configuration

### Environment Variables

Create a `.env` file in the `insights-app` directory:

```env
VITE_API_URL=http://localhost:8000
```

If not set, the app defaults to `http://localhost:8000`.

## Running the Application

### 1. Start the Backend API

```bash
cd insights-api
pip install -r requirements.txt
python api_service.py
```

The API will run on `http://localhost:8000`

### 2. Start the Frontend App

```bash
cd insights-app
pnpm install
pnpm dev
```

The app will run on `http://localhost:5173`

### 3. Using the Chat

1. Click the sparkle ✨ button in the floating navigation bar
2. The AI Assistant sidebar will open on the right
3. Type your message in the input field
4. Press Enter or click the send button
5. Wait for the AI response (you'll see a "Thinking..." indicator)
6. Continue the conversation!

## Message Types

- **User Messages**: Displayed on the right with a purple gradient background
- **AI Messages**: Displayed on the left with a white background and border
- **Error Messages**: Displayed with a red background if something goes wrong
- **Loading Indicator**: Shows "Thinking..." while processing

## Error Handling

If the API is unavailable or returns an error:
- An error message is displayed in the chat
- The error is logged to the browser console
- The user can retry by sending another message

## Future Enhancements

- Persistent chat history (localStorage or database)
- Multi-session support with session switching
- Rich message formatting (markdown, code blocks)
- File attachments
- Voice input
- Export chat history

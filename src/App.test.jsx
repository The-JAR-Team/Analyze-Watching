import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { vi } from 'vitest';
import App from './App';

const face = vi.hoisted(() => ({ onResults: null }));

vi.mock('@mediapipe/face_mesh', () => ({
  FaceMesh: class {
    setOptions() {}
    onResults(callback) {
      face.onResults = callback;
    }
    send() {}
    close() {}
  },
}));
vi.mock('@mediapipe/camera_utils', () => ({
  Camera: class {
    start() {}
    stop() {}
  },
}));
vi.mock('react-youtube', () => ({
  default: ({ videoId }) => <div data-testid="youtube">{videoId}</div>,
}));
vi.mock('react-chartjs-2', () => ({ Bar: () => <div data-testid="chart" /> }));

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(axios, 'get').mockResolvedValue({ data: { videos: ['abcdefghijk'] } });
  vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const fillUser = async (user) => {
  await user.selectOptions(screen.getByLabelText('Lecture Subject:'), 'Math');
  await user.type(screen.getByLabelText('User Name:'), 'Test User');
  await user.type(screen.getByLabelText('User Profile:'), 'Student');
};

test('question mode offers the videos from the list', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.getByLabelText('YouTube Video URL:')).toBeInTheDocument();

  await user.selectOptions(screen.getByLabelText('Mode:'), 'question');

  expect(await screen.findByRole('option', { name: 'abcdefghijk' })).toBeInTheDocument();
  expect(screen.queryByLabelText('YouTube Video URL:')).not.toBeInTheDocument();
});

test('a link that is not a YouTube video does not start a session', async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  const user = userEvent.setup();
  render(<App />);
  await fillUser(user);
  await user.type(screen.getByLabelText('YouTube Video URL:'), 'https://example.com/video');
  await user.click(screen.getByRole('button', { name: 'Start Session' }));

  expect(alert).toHaveBeenCalledWith('Please enter a valid YouTube URL.');
  expect(screen.getByRole('heading', { name: 'Start a New Session' })).toBeInTheDocument();
});

test('a session runs from the form to the saved summary and back', async () => {
  const user = userEvent.setup();
  render(<App />);
  await fillUser(user);
  await user.type(screen.getByLabelText('YouTube Video URL:'), 'https://youtu.be/dQw4w9WgXcQ');
  await user.click(screen.getByRole('button', { name: 'Start Session' }));

  expect(screen.getByTestId('youtube')).toHaveTextContent('dQw4w9WgXcQ');
  expect(face.onResults).toBeTypeOf('function');

  await user.click(screen.getByRole('button', { name: 'End Session' }));

  expect(await screen.findByRole('heading', { name: 'Session Summary' })).toBeInTheDocument();
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post.mock.calls[0][1]).toMatchObject({
    lecture: { subject: 'Math', videoId: 'dQw4w9WgXcQ' },
    user: { name: 'Test User', profile: 'Student' },
  });
  expect(await screen.findByText('Session data saved to the server.')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Back to Main' }));
  expect(screen.getByRole('heading', { name: 'Start a New Session' })).toBeInTheDocument();
});

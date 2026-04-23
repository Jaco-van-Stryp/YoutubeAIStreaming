using OpenAI.Chat;
using System.ClientModel;
using System.Net.Http.Json;
using System.Text.Json;
using YoutubeAIStreaming.Dtos;
using YoutubeAIStreaming.Enums;
using YoutubeAIStreaming.Interfaces;

namespace YoutubeAIStreaming.Services
{
    public class GrokService : IGrokService
    {
        private readonly ChatClient _chatClient;
        private readonly HttpClient _httpClient;

        private static readonly JsonSerializerOptions _jsonOptions = new()
        {
            PropertyNameCaseInsensitive = true
        };

        public GrokService(ChatClient chatClient, IHttpClientFactory httpClientFactory)
        {
            _chatClient = chatClient;
            _httpClient = httpClientFactory.CreateClient("GrokTts");
        }

        public async Task<IEnumerable<GenerateConversationOutputDto>> GenerateConversationTextAsync(GenerateConversationInputDto input)
        {
            List<ChatMessage> messages =
            [
                new SystemChatMessage(input.systemPrompt),
                new UserChatMessage(input.userMessage)
            ];

            ClientResult<ChatCompletion> result = await _chatClient.CompleteChatAsync(messages);
            string content = result.Value.Content[0].Text;

            return JsonSerializer.Deserialize<GenerateConversationOutputDto[]>(content, _jsonOptions)
                ?? [];
        }

        public async Task<byte[]> GenerateAudioAsync(string audioText, Voices voice)
        {
            var requestBody = new
            {
                text = audioText,
                voice_id = voice.ToString().ToLowerInvariant(),
                language = "en"
            };

            using HttpResponseMessage response = await _httpClient.PostAsJsonAsync("tts", requestBody);
            response.EnsureSuccessStatusCode();

            return await response.Content.ReadAsByteArrayAsync();
        }
    }
}

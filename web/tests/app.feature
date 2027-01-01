Feature: Web app skeleton
  The skeleton shows that the web app starts and that its first page can be opened.
  It holds no product feature.

  Scenario: The home page opens
    Given the web app is started
    When a reader opens the home page
    Then the page heading reads "Samiksha AI"
    And the page has no accessibility problems

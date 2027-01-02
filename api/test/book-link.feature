@spec-001
Feature: Recognise a supported Project Gutenberg book link
  The link check takes the text a reader gives and answers with a book id or a refusal.
  In the texts below, {space}, {tab}, {LF}, {CR}, {NBSP} and {SHY} stand for a space, a tab,
  a line feed, a carriage return, a non-breaking space and a soft hyphen.

  @AC1
  Scenario Outline: Each supported path gives the book id
    When the link check is given "https://www.gutenberg.org<path>"
    Then the link check answers book id 1342

    Examples:
      | path                               |
      | /ebooks/1342                       |
      | /ebooks/1342/                      |
      | /ebooks/1342.txt.utf-8             |
      | /cache/epub/1342/pg1342.txt        |
      | /cache/epub/1342/pg1342-images.html |

  @AC2
  Scenario Outline: Both site names, both schemes, any case and the standard port are accepted
    When the link check is given "<start>/ebooks/84"
    Then the link check answers book id 84

    Examples:
      | start                         |
      | http://gutenberg.org          |
      | https://www.gutenberg.org:443 |
      | http://www.gutenberg.org:80   |
      | HTTPS://WWW.Gutenberg.ORG     |

  @AC3
  Scenario Outline: Extra text after ? or # and blank characters around the link change nothing
    When the link check is given "<link>"
    Then the link check answers book id 1342

    Examples:
      | link                                                                  |
      | https://www.gutenberg.org/ebooks/1342?ref=share#bibrec                |
      | {space}{space}https://www.gutenberg.org/ebooks/1342{space}{space}     |
      | {tab}https://www.gutenberg.org/ebooks/1342{tab}                       |
      | https://www.gutenberg.org/ebooks/1342{LF}{CR}{LF}                     |
      | https://www.gutenberg.org/ebooks/1342?ref=a{LF}2                      |

  @AC3
  Scenario Outline: A hidden character around or inside the link gets it refused
    When the link check is given "<link>"
    Then the link is refused

    Examples:
      | link                                                |
      | {NBSP}https://www.gutenberg.org/ebooks/1342         |
      | https://www.gutenberg.org/ebooks/1342{NBSP}         |
      | https://www.gutenberg.org/ebooks/1342{LF}2          |
      | https://www.gutenberg.org/ebooks/1342{tab}2         |
      | https://www.gutenberg.org/ebooks/1342{LF}?ref=share |
      | https://www.guten{SHY}berg.org/ebooks/1342          |

  @AC4
  Scenario Outline: A book number that starts with 0 is refused
    When the link check is given "https://www.gutenberg.org<path>"
    Then the link is refused

    Examples:
      | path                            |
      | /ebooks/001342                  |
      | /ebooks/0000000001342           |
      | /ebooks/0                       |
      | /ebooks/000                     |
      | /cache/epub/001342/pg001342.txt |
      | /cache/epub/001342/pg1342.txt   |
      | /cache/epub/1342/pg001342.txt   |

  @AC4
  Scenario: A book number with a 0 that is not at the start is accepted
    When the link check is given "https://www.gutenberg.org/ebooks/1340"
    Then the link check answers book id 1340

  @AC5
  Scenario Outline: A missing, malformed, too long or mismatched book number is refused
    When the link check is given "https://www.gutenberg.org<path>"
    Then the link is refused

    Examples:
      | path                        |
      | /ebooks/                    |
      | /ebooks/abc                 |
      | /ebooks/12a                 |
      | /ebooks/1234567890          |
      | /cache/epub/1342/pg84.txt   |

  @AC5
  Scenario: A book number of 9 digits is accepted
    When the link check is given "https://www.gutenberg.org/ebooks/123456789"
    Then the link check answers book id 123456789

  @AC6
  Scenario Outline: A link to another site is refused
    When the link check is given "<site>/ebooks/1342"
    Then the link is refused

    Examples:
      | site                              |
      | https://example.com               |
      | https://gutenberg.org.example.com |
      | https://mirror.gutenberg.org      |
      | https://www.gutenberg.org.        |
      | https://127.0.0.1                 |

  @AC7
  Scenario Outline: Another path on a supported site is refused
    When the link check is given "https://www.gutenberg.org<path>"
    Then the link is refused

    Examples:
      | path                         |
      | /                            |
      | /about/                      |
      | /ebooks/1342/extra           |
      | /EBOOKS/1342                 |
      | /ebooks/1342.epub3.images    |
      | /cache/epub/1342/pg1342.txt/ |

  @AC8
  Scenario Outline: Text that does not start with https:// or http:// is refused
    When the link check is given "<text>"
    Then the link is refused

    Examples:
      | text                                  |
      |                                       |
      | pride and prejudice                   |
      | www.gutenberg.org/ebooks/1342         |
      | https:www.gutenberg.org/ebooks/1342   |
      | ftp://www.gutenberg.org/ebooks/1342   |
      | file:///ebooks/1342                   |

  @AC9
  Scenario Outline: A user name, password or non-standard port gets the link refused
    When the link check is given "<link>"
    Then the link is refused

    Examples:
      | link                                                  |
      | https://someone@www.gutenberg.org/ebooks/1342         |
      | https://someone:secret@www.gutenberg.org/ebooks/1342  |
      | https://www.gutenberg.org:8080/ebooks/1342            |
      | https://www.gutenberg.org:80/ebooks/1342              |
      | http://www.gutenberg.org:443/ebooks/1342              |

  @AC10
  Scenario: A link of exactly 2,048 characters is accepted
    When the link check is given "https://www.gutenberg.org/ebooks/1342?" padded with "a" to 2048 characters
    Then the link check answers book id 1342

  @AC10
  Scenario Outline: A link of 2,049 characters is refused, blank characters included
    When the link check is given "<link>" padded with "<padding>" to 2049 characters
    Then the link is refused

    Examples:
      | link                                   | padding |
      | https://www.gutenberg.org/ebooks/1342? | a       |
      | https://www.gutenberg.org/ebooks/1342  | {space} |

  @AC11
  Scenario: A link with several faults gets one refusal
    When the link check is given "ftp://someone@example.com:21/book"
    Then the refusal has the code "invalid-url"
    And the refusal is marked as not worth retrying
    And the refusal says "This is not a supported Project Gutenberg book link. Use a link such as https://www.gutenberg.org/ebooks/1342."

  @AC12
  Scenario: An accepted link is checked without any network request
    Given every network request fails the test
    When the link check is given "https://www.gutenberg.org/ebooks/1342"
    Then the link check answers book id 1342
    And no network request was attempted

  @AC12
  Scenario: A refused link is checked without any network request
    Given every network request fails the test
    When the link check is given "https://example.com/book"
    Then the link is refused
    And no network request was attempted
